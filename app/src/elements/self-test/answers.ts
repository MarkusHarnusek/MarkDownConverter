import type { AnswerKind } from "../../types/index.ts";
import type { Section } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { splitOptions } from "../../core/block-tags.ts";
import { escapeHtml } from "../../core/escape.ts";
import { ICONS } from "../../core/icons.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { shuffleSeeded } from "../../core/shuffle.ts";
import { onAction, renderButton } from "./action.ts";
import { renderTypedInput } from "./typed-input.ts";

/*
 * The answers a question can ask for. Each renders one element with `data-part`, which holds the
 * right answers in data attributes: runtime/parts.ts reads them to check what the reader did.
 * They return "" when the section has no usable content, and report what is wrong with it.
 */

type AnswerRenderer = (sections: readonly Section[], idPrefix: string, context: ConversionContext) => string;

export interface AnswerType {
	kind: AnswerKind;
	render: AnswerRenderer;
}

/** The answer types by tag. Neighboring `#tf` and `#input` lines form one answer. */
export const ANSWER_TYPES: ReadonlyMap<string, AnswerType> = new Map<string, AnswerType>([
	["mc", { kind: "choice", render: renderChoice }],
	["tf", { kind: "true-false", render: renderTrueFalse }],
	["input", { kind: "input", render: renderInputs }],
	["match", { kind: "match", render: renderMatch }],
	["order", { kind: "order", render: renderOrder }],
	["label", { kind: "label", render: renderLabels }],
]);

/** The lines of a section that are not blank, with their line numbers. */
export function contentLines({ lines, firstLine }: Section): { text: string; line: number }[] {
	return lines.map((text, i) => ({ text: text.trim(), line: firstLine + i })).filter(({ text }) => text !== "");
}

/* === #mc: `[x] right` and `[ ] wrong` options === */

const OPTION_PATTERN = /^(?:[-*+]\s+)?\[([ xX]?)\]\s*(.+)$/;

/** Radio buttons when one option is right; checkboxes when several are, or with `#mc(multiple)`. */
function renderChoice([section]: readonly Section[], idPrefix: string, context: ConversionContext): string {
	if (!section) return "";
	const options: { text: string; isCorrect: boolean }[] = [];
	for (const { text, line } of contentLines(section)) {
		const [, mark, label] = OPTION_PATTERN.exec(text) ?? [];
		if (mark === undefined || label === undefined) {
			context.report(line, `Not an option: "${text}". Options start with [x] or [ ].`);
			continue;
		}
		options.push({ text: label, isCorrect: mark.toLowerCase() === "x" });
	}

	const correctCount = options.filter(({ isCorrect }) => isCorrect).length;
	if (correctCount === 0) context.report(section.line, "This #mc has no right option. Mark one with [x].");
	if (options.length === 0) return "";

	const isMultiple = correctCount > 1 || splitOptions(section.tag.options).includes("multiple");
	const type = isMultiple ? "checkbox" : "radio";
	const items = options.map(
		({ text, isCorrect }) =>
			`<label class="markdown-option"><input type="${type}" class="markdown-option-input" name="${idPrefix}"${isCorrect ? " data-correct" : ""} />` +
			`<span class="markdown-option-text">${parseEscapedInline(text)}</span></label>`,
	);
	const note = isMultiple
		? `<p class="markdown-part-note" id="${idPrefix}-note">Choose all that apply.</p>`
		: `<p class="markdown-visually-hidden" id="${idPrefix}-note">Choose one.</p>`;
	return (
		`<div class="markdown-part markdown-choice" data-part="choice" role="${isMultiple ? "group" : "radiogroup"}" aria-labelledby="${idPrefix}-note">` +
		`${note}${items.join("")}</div>`
	);
}

/* === #tf(true) statement === */

function renderTrueFalse(sections: readonly Section[], idPrefix: string, context: ConversionContext): string {
	const rows = sections.flatMap(({ tag, line }, i) => {
		const answer = tag.options?.toLowerCase();
		if (answer !== "true" && answer !== "false") {
			context.report(line, "#tf needs its answer: #tf(true) or #tf(false).");
			return [];
		}
		const name = `${idPrefix}-${i}`;
		const statement = tag.content && `<span class="markdown-statement-text" id="${name}">${parseEscapedInline(tag.content)}</span>`;
		const label = tag.content ? `aria-labelledby="${name}"` : `aria-label="True or false"`;
		const choice = (value: string, text: string) =>
			`<label class="markdown-toggle-option"><input type="radio" class="markdown-toggle-input" name="${name}" value="${value}" /><span>${text}</span></label>`;
		return [
			`<div class="markdown-statement" data-answer="${answer}">${statement}` +
				`<div class="markdown-toggle" role="radiogroup" ${label}>${choice("true", "True")}${choice("false", "False")}</div></div>`,
		];
	});
	return rows.length > 0 ? `<div class="markdown-part markdown-statements" data-part="true-false">${rows.join("")}</div>` : "";
}

/* === #input(answer) unit === */

function renderInputs(sections: readonly Section[], idPrefix: string, context: ConversionContext): string {
	const inputs = sections.flatMap(({ tag, line }, i) => {
		if (!tag.options) {
			context.report(line, "#input needs its answer, such as #input(42).");
			return [];
		}
		const unit = tag.content;
		const label = sections.length > 1 ? `Answer ${i + 1}` : "Answer";
		return [
			`<span class="markdown-input-field">` +
				renderTypedInput({ answer: tag.options, label: unit ? `${label} in ${unit}` : label, id: `${idPrefix}-${i}`, unit }) +
				(unit && `<span class="markdown-input-unit">${parseEscapedInline(unit)}</span>`) +
				`</span>`,
		];
	});
	return inputs.length > 0 ? `<div class="markdown-part markdown-inputs" data-part="input">${inputs.join("")}</div>` : "";
}

/* === #match: `term :: definition` === */

const PAIR_PATTERN = /^(|.*?\s)::(?:\s+(.*))?$/;

/** Splits `left :: right` at the first `::` that stands alone, so `std::move` stays whole. */
export function splitPair(text: string): { left: string; right: string } | null {
	const match = PAIR_PATTERN.exec(text);
	return match ? { left: (match[1] ?? "").trim(), right: (match[2] ?? "").trim() } : null;
}

/** A line with no term, `:: definition`, adds a definition that fits nothing. */
function renderMatch([section]: readonly Section[], _idPrefix: string, context: ConversionContext): string {
	if (!section) return "";
	const pairs: { left: string; right: string }[] = [];
	for (const { text, line } of contentLines(section)) {
		const pair = splitPair(text);
		if (pair?.right) pairs.push(pair);
		else context.report(line, `Not a pair: "${text}". Pairs are written as term :: definition.`);
	}
	const terms = pairs.filter(({ left }) => left !== "");
	if (terms.length === 0) {
		context.report(section.line, "This #match has no pairs.");
		return "";
	}

	// Terms with the same definition share it.
	const definitions = shuffleSeeded([...new Set(pairs.map(({ right }) => right))], section.lines.join("\n"));
	const letterOf = (definition: string) => toLetter(definitions.indexOf(definition));

	const termItems = terms.map(
		({ left, right }) =>
			`<li><button type="button" class="markdown-match-item" data-side="term" data-answer="${letterOf(right)}" aria-pressed="false" ${onAction("click", "pick-match")}>` +
			`<span class="markdown-match-letter" data-letter-slot></span><span class="markdown-match-text">${parseEscapedInline(left)}</span></button></li>`,
	);
	const definitionItems = definitions.map((definition) => {
		const letter = letterOf(definition);
		const isShared = terms.filter(({ right }) => right === definition).length > 1;
		return (
			`<li><button type="button" class="markdown-match-item" data-side="definition" data-letter="${letter}"${isShared ? " data-shared" : ""} aria-pressed="false" ${onAction("click", "pick-match")}>` +
			`<span class="markdown-match-letter">${letter}</span><span class="markdown-match-text">${parseEscapedInline(definition)}</span></button></li>`
		);
	});
	return (
		`<div class="markdown-part markdown-match" data-part="match"><p class="markdown-part-note">Pick a term, then what belongs to it.</p>` +
		`<div class="markdown-match-columns"><ul class="markdown-match-list" aria-label="Terms">${termItems.join("")}</ul>` +
		`<ul class="markdown-match-list" aria-label="Definitions">${definitionItems.join("")}</ul></div></div>`
	);
}

/** 0 → A, 25 → Z, 26 → AA. */
function toLetter(index: number): string {
	const last = String.fromCharCode(65 + (index % 26));
	return index < 26 ? last : toLetter(Math.floor(index / 26) - 1) + last;
}

/* === #order: one step per line, in the right order === */

const LIST_MARKER_PATTERN = /^(?:\d+\.|[-*+])\s+/;

function renderOrder([section]: readonly Section[], _idPrefix: string, context: ConversionContext): string {
	if (!section) return "";
	const steps = contentLines(section).map(({ text }, position) => ({ text: text.replace(LIST_MARKER_PATTERN, ""), position }));
	if (steps.length < 2) {
		context.report(section.line, "This #order needs at least two steps, one per line.");
		return "";
	}

	const items = shuffleSeeded(steps, section.lines.join("\n")).map(
		({ text, position }) =>
			`<li class="markdown-order-item" data-position="${position}" ${onAction("pointerdown", "drag")}>` +
			`<span class="markdown-order-grip">${ICONS.grip}</span><span class="markdown-order-text">${parseEscapedInline(text)}</span>` +
			`<span class="markdown-order-controls">` +
			renderButton(ICONS.up, "move-up", "icon", 'aria-label="Move up"') +
			renderButton(ICONS.down, "move-down", "icon", 'aria-label="Move down"') +
			`</span></li>`,
	);
	return (
		`<div class="markdown-part markdown-order" data-part="order"><p class="markdown-part-note">Drag the steps into order, or use the arrows.</p><p class="markdown-visually-hidden" role="status" data-order-status></p>` +
		`<ol class="markdown-order-list">${items.join("")}</ol></div>`
	);
}

/* === #label(image) alt text: `(x, y) name` === */

const PIN_PATTERN = /^\(\s*(\d+(?:\.\d+)?)\s*%?\s*,\s*(\d+(?:\.\d+)?)\s*%?\s*\)\s*(.+)$/;

/** Numbered pins on an image, and a text field for the name of each. Positions are percentages. */
function renderLabels([section]: readonly Section[], idPrefix: string, context: ConversionContext): string {
	if (!section) return "";
	const { options: source, content: alt } = section.tag;
	if (!source) {
		context.report(section.line, "#label needs an image, such as #label(board.svg).");
		return "";
	}

	const pins: { x: number; y: number; name: string }[] = [];
	for (const { text, line } of contentLines(section)) {
		const [, x, y, name] = PIN_PATTERN.exec(text) ?? [];
		if (x === undefined || y === undefined || name === undefined || Number(x) > 100 || Number(y) > 100) {
			context.report(line, `Not a label: "${text}". Labels are written as (x, y) name, with x and y from 0 to 100.`);
			continue;
		}
		pins.push({ x: Number(x), y: Number(y), name });
	}
	if (pins.length === 0) {
		context.report(section.line, "This #label has no labels.");
		return "";
	}

	const markers = pins.map(
		({ x, y }, i) =>
			`<label class="markdown-pin" for="${idPrefix}-${i}" style="left: ${x}%; top: ${y}%" aria-hidden="true">${i + 1}</label>`,
	);
	const fields = pins.map(
		({ name }, i) =>
			`<li class="markdown-label-field"><span class="markdown-label-number" aria-hidden="true">${i + 1}</span>` +
			`${renderTypedInput({ answer: name, label: `Label ${i + 1}`, id: `${idPrefix}-${i}` })}</li>`,
	);
	return (
		`<div class="markdown-part markdown-labels" data-part="label"><div class="markdown-labels-figure">` +
		`<img src="${escapeHtml(source)}" alt="${escapeHtml(alt)}" class="markdown-image" />${markers.join("")}</div>` +
		`<ol class="markdown-labels-list">${fields.join("")}</ol></div>`
	);
}
