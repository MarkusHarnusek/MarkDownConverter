import type { Exam } from "../../types/index.ts";
import type { Block, SourceLines } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { CodeTracker, parseTag, readBlock, splitOptions } from "../../core/block-tags.ts";
import { escapeHtml } from "../../core/escape.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { renderButton } from "./action.ts";
import { joinHtml, renderBody } from "./content.ts";
import { renderQuestion } from "./question.ts";

const DEFAULT_PASS_PERCENT = 50;
const PASS_PATTERN = /^(?:pass\s*[=:]?\s*)?(\d{1,3})\s*%$/;

/**
 * One `#exam[title](pass 60%, paged)` … `#exame` exam: its questions, and any markdown between
 * them. It has no time limit. A question and the markdown above it form a page; with `paged`,
 * one page is shown at a time.
 */
export function renderExam(block: Block, context: ConversionContext): string {
	const { title } = block.tag;
	const examIndex = context.exams.length;
	const { passPercent, isPaged } = readOptions(block, context);
	const exam: Exam = { title, passPercent, points: 0, questionIndexes: [] };
	context.exams.push(exam);

	const pages: string[] = [];
	// Markdown waiting for the question it introduces. What is left at the end closes the exam.
	let intro = "";
	for (const part of splitQuestions(block)) {
		if (!isBlock(part)) {
			intro = renderBody(part, context);
			continue;
		}
		if (!part.closed) context.report(part.line, "This #q block has no #qe line.");
		exam.questionIndexes.push(context.questions.length);
		const question = renderQuestion(part, context, { examIndex, number: pages.length + 1 });
		const introBlock = intro && `<div class="markdown-flow">${intro}</div>`;
		pages.push(`<div class="markdown-exam-page"${isPaged && pages.length > 0 ? " hidden" : ""}>${joinHtml([introBlock, question])}</div>`);
		intro = "";
	}
	exam.points = exam.questionIndexes.reduce((sum, index) => sum + (context.questions[index]?.points ?? 0), 0);

	const count = pages.length;
	if (count === 0) context.report(block.line, "This exam has no questions. Add one with #q … #qe.");

	const facts = [
		`${count} ${count === 1 ? "question" : "questions"}`,
		`${exam.points} ${exam.points === 1 ? "point" : "points"}`,
		`${passPercent}% to pass`,
	];
	const numbers = pages.map((_, i) => {
		const current = isPaged && i === 0 ? ' aria-current="true"' : "";
		return `<li>${renderButton(`${i + 1}`, "exam-go", "icon", `data-page="${i}" aria-label="Question ${i + 1}"${current}`)}</li>`;
	});

	return joinHtml([
		`<section class="markdown-exam" data-exam-index="${examIndex}" data-pass="${passPercent}"${isPaged ? " data-paged" : ""} aria-label="${escapeHtml(title ?? "Exam")}">`,
		`<div class="markdown-exam-header"><p class="markdown-exam-title">${title ? parseEscapedInline(title) : "Exam"}</p>` +
			`<ul class="markdown-exam-facts">${facts.map((fact) => `<li>${fact}</li>`).join("")}</ul></div>`,
		renderResult(passPercent),
		count > 0 ? `<nav class="markdown-exam-nav" aria-label="Questions"><ol class="markdown-exam-numbers">${numbers.join("")}</ol></nav>` : "",
		...pages,
		intro && `<div class="markdown-flow">${intro}</div>`,
		count > 0 ? renderFooter(isPaged && count > 1) : "",
		`</section>`,
	]);
}

function readOptions({ tag, line }: Block, context: ConversionContext): { passPercent: number; isPaged: boolean } {
	let passPercent = DEFAULT_PASS_PERCENT;
	let isPaged = false;
	for (const option of splitOptions(tag.options)) {
		const percent = Number(PASS_PATTERN.exec(option)?.[1]);
		if (option === "paged") isPaged = true;
		else if (percent <= 100) passPercent = percent;
		else context.report(line, `Unknown exam option "${option}". Use "pass 60%" or "paged".`);
	}
	return { passPercent, isPaged };
}

function isBlock(part: Block | SourceLines): part is Block {
	return "tag" in part;
}

/** The questions of an exam, and the lines between them. */
function splitQuestions(exam: SourceLines): (Block | SourceLines)[] {
	const parts: (Block | SourceLines)[] = [];
	const code = new CodeTracker();
	let start = 0;
	const addLines = (end: number) => {
		if (end > start) parts.push({ lines: exam.lines.slice(start, end), firstLine: exam.firstLine + start });
	};

	for (let i = 0; i < exam.lines.length; ) {
		const line = exam.lines[i] ?? "";
		const question = !code.isCode(line) && parseTag(line)?.name === "q" ? readBlock(exam, i) : null;
		if (question) {
			addLines(i);
			parts.push(question);
			i = question.end;
			start = i;
		} else {
			i++;
		}
	}
	addLines(exam.lines.length);
	return parts;
}

/** Filled in and shown when the exam is finished. The mark on the bar is where passing starts. */
function renderResult(passPercent: number): string {
	return (
		`<div class="markdown-reveal" data-exam-result hidden><div class="markdown-exam-result" tabindex="-1">` +
		`<p class="markdown-exam-percent" data-percent></p>` +
		`<div class="markdown-exam-verdict"><p class="markdown-exam-outcome" data-outcome role="status"></p><p class="markdown-exam-score" data-exam-score></p></div>` +
		`<div class="markdown-exam-bar" style="--md-pass: ${passPercent}%" aria-hidden="true"><span class="markdown-exam-bar-fill"></span></div>` +
		`<div class="markdown-exam-result-actions">` +
		renderButton("Retry mistakes", "exam-retry", "primary") +
		renderButton("Start over", "exam-restart") +
		`</div><p class="markdown-exam-ungraded" data-exam-ungraded></p></div></div>`
	);
}

function renderFooter(hasPages: boolean): string {
	const move = hasPages
		? renderButton("Previous", "exam-previous", "secondary", "disabled") + renderButton("Next", "exam-next", "primary")
		: "";
	return (
		`<div class="markdown-exam-footer"><p class="markdown-exam-status" role="status"></p>` +
		`<div class="markdown-exam-footer-actions">${move}${renderButton("Finish exam", "exam-finish", "primary", hasPages ? "hidden" : "")}</div></div>`
	);
}
