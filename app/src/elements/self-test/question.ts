import type { Question } from "../../types/index.ts";
import type { Block, Section } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import type { AnswerType } from "./answers.ts";
import { splitOptions, splitSections, trimBlankLines } from "../../core/block-tags.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { onAction, renderButton } from "./action.ts";
import { ANSWER_TYPES } from "./answers.ts";
import { QuestionBlanks, measureContext } from "./blanks.ts";
import { joinHtml, renderBody, renderDisclosure, renderSection } from "./content.ts";

/** Where a question of an exam is. */
export interface ExamPlace {
	examIndex: number;
	/** Counted from 1. */
	number: number;
}

const POINTS_PATTERN = /^(\d+(?:\.\d+)?)\s*(?:p|points?)?$/;

/**
 * One `#q(points) prompt` … `#qe` question: the prompt and any markdown, the answers it asks
 * for, hints, and what is shown after answering. In an exam it has no buttons of its own, and
 * its answer and solution stay hidden until the exam is finished.
 */
export function renderQuestion(block: Block, context: ConversionContext, place: ExamPlace | null = null): string {
	const index = context.questions.length;
	const id = `md-q${index}`;
	const { body, sections } = splitSections(block);
	const { points, isExplicit } = readPoints(block, context);

	const question: Question = { prompt: block.tag.content, points, kinds: [], examIndex: place?.examIndex ?? null };
	context.questions.push(question);

	const blanks = new QuestionBlanks();
	const promptText = blanks.hideInText(block.tag.content);
	const bodyLines = blanks.hideInLines(trimBlankLines(body));
	const contextStart = measureContext(context);
	const prompt = promptText && `<p class="markdown-question-prompt" id="${id}">${blanks.show(parseEscapedInline(promptText))}</p>`;
	const bodyHtml = blanks.show(renderBody(bodyLines, context));
	blanks.clearFromContext(context, contextStart);
	if (blanks.count > 0) question.kinds.push("blanks");

	const answers = groupAnswers(sections).map(({ type, sections }, i) => {
		const html = type.render(sections, `${id}-${i}`, context);
		if (html !== "") question.kinds.push(type.kind);
		return html;
	});
	const isOpen = question.kinds.length === 0;
	if (isOpen) question.kinds.push("open");

	const renderAll = (name: string) =>
		joinHtml(sections.filter(({ tag }) => tag.name === name).map((section) => renderSection(section, context)));
	const modelAnswer = renderAll("a");
	const explanation = renderAll("explain");
	const explanationBlock = explanation && `<div class="markdown-explanation markdown-flow">${explanation}</div>`;

	let actions = "";
	let after = "";
	if (isOpen && !place) {
		// Nothing to check: the reader opens the answer and compares.
		const content = joinHtml([modelAnswer, explanationBlock]);
		answers.push(content && renderDisclosure("Answer", content, "markdown-answer"));
	} else {
		const note = isOpen ? `<p class="markdown-part-note">Sample answer</p>` : "";
		const sample = modelAnswer && `<div class="markdown-model-answer markdown-flow">${note}${modelAnswer}</div>`;
		after = joinHtml([sample, explanationBlock, isOpen ? renderGrade() : ""]);
		if (isOpen) answers.push(renderOpenAnswer(id));
		if (!place) actions = renderActions();
	}

	const badge =
		place || isExplicit
			? `<span class="markdown-question-points" data-score-text>${points} ${points === 1 ? "point" : "points"}</span>`
			: "";
	const number = place ? `<span class="markdown-question-number" aria-hidden="true">${place.number}</span>` : "";
	const header = `${number}${prompt}${badge}`;
	const label = place ? `aria-label="Question ${place.number}"` : prompt ? `aria-labelledby="${id}"` : `aria-label="Question"`;

	return joinHtml([
		`<section class="markdown-question" data-question-index="${index}" data-points="${points}"${place ? " data-in-exam" : ""} ${label} ${onAction("input", "edit")} ${onAction("keydown", "question-key")}>`,
		header && `<div class="markdown-question-header">${header}</div>`,
		bodyHtml && `<div class="markdown-question-body markdown-flow">${bodyHtml}</div>`,
		...answers,
		renderHints(sections, context),
		actions,
		after && `<div class="markdown-reveal" data-after-answer hidden><div class="markdown-question-after">${after}</div></div>`,
		renderSolution(sections, context, place !== null),
		`</section>`,
	]);
}

function readPoints({ tag, line }: Block, context: ConversionContext): { points: number; isExplicit: boolean } {
	const [option] = splitOptions(tag.options);
	if (option === undefined) return { points: 1, isExplicit: false };

	const points = Number(POINTS_PATTERN.exec(option)?.[1]);
	if (points > 0) return { points, isExplicit: true };
	context.report(line, `"${option}" is not a number of points, such as #q(2p).`);
	return { points: 1, isExplicit: false };
}

/** The answer sections with their types. Neighboring `#tf` or `#input` lines are one answer. */
function groupAnswers(sections: readonly Section[]): { type: AnswerType; sections: Section[] }[] {
	const groups: { type: AnswerType; sections: Section[] }[] = [];
	let previousName = "";
	for (const section of sections) {
		const { name } = section.tag;
		const type = ANSWER_TYPES.get(name);
		const last = groups.at(-1);
		if (type && last && name === previousName && (name === "tf" || name === "input")) last.sections.push(section);
		else if (type) groups.push({ type, sections: [section] });
		previousName = name;
	}
	return groups;
}

function renderOpenAnswer(id: string): string {
	return `<div class="markdown-part markdown-open" data-part="open"><textarea class="markdown-input markdown-open-input" id="${id}-open" rows="3" aria-label="Your answer" placeholder="Your answer"></textarea></div>`;
}

const GRADES = [
	{ grade: 0, label: "Wrong" },
	{ grade: 0.5, label: "Partly right" },
	{ grade: 1, label: "Right" },
];

/** The reader compares an open answer with the sample, and grades it. */
function renderGrade(): string {
	const buttons = GRADES.map(({ grade, label }) => renderButton(label, "grade", "secondary", `data-grade="${grade}" aria-pressed="false"`));
	return `<div class="markdown-grade" role="group" aria-label="Grade your answer"><span class="markdown-grade-label">How was your answer?</span>${buttons.join("")}</div>`;
}

/** Each hint is offered once the one before it is open: the stylesheet hides the rest. */
function renderHints(sections: readonly Section[], context: ConversionContext): string {
	const hints = sections.filter(({ tag }) => tag.name === "hint");
	if (hints.length === 0) return "";
	const items = hints.map((hint, i) =>
		renderDisclosure(hints.length > 1 ? `Hint ${i + 1} of ${hints.length}` : "Hint", renderSection(hint, context), "markdown-chained"),
	);
	return `<div class="markdown-hints">${items.join("")}</div>`;
}

function renderActions(): string {
	return (
		`<div class="markdown-question-actions">` +
		renderButton("Check", "check", "primary") +
		renderButton("Try again", "retry", "secondary", "hidden") +
		renderButton("Show answer", "show-answer", "secondary", "hidden") +
		`<p class="markdown-question-status" role="status"></p></div>`
	);
}

/** The worked solution. Its `#step` parts open one after the other, starting with the first. */
function renderSolution(sections: readonly Section[], context: ConversionContext, isHidden: boolean): string {
	const parts = sections.filter(({ tag }) => tag.name === "solution").map((section) => renderSection(section, context));
	const steps = sections
		.filter(({ tag }) => tag.name === "step")
		.map((step, i) => {
			const title = step.tag.content ? `Step ${i + 1}: ${parseEscapedInline(step.tag.content)}` : `Step ${i + 1}`;
			return renderDisclosure(title, renderBody(step, context), "markdown-chained", i === 0 ? "open" : "");
		});
	if (steps.length > 0) parts.push(`<div class="markdown-steps">${steps.join("")}</div>`);

	const content = joinHtml(parts);
	return content && renderDisclosure("Solution", content, "markdown-solution", isHidden ? "data-after-answer hidden" : "");
}
