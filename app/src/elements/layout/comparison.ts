import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { findClosing } from "../../core/brackets.ts";
import { escapeHtml } from "../../core/escape.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { toPlainText } from "../../core/plain-text.ts";
import { contentLines } from "../self-test/answers.ts";

/** Between the parts of a row, with a space on either side, so that `std::vector` stays one part. */
const SEPARATOR_PATTERN = /\s+::\s+/;

/**
 * `#vs[A][B]`, then one row per line, `A's side :: B's side`, or `aspect :: A's side :: B's side`.
 * A table with a column per side, so the rows line up; with aspects, they head the rows.
 */
export function renderComparison(block: Block, context: ConversionContext): string {
	const { tag, line } = block;
	const names = readNames(tag.content);
	if (!names || tag.options !== null) {
		context.report(line, "Write the two things to compare in brackets: #vs[Stack][Heap].");
	}
	const [left = "", right = "", rest = ""] = names ?? ["", "", tag.content];
	if (rest !== "") {
		context.report(line, "Write the rows of #vs below its tag line, one per line: A's side :: B's side.");
	}

	const rows = contentLines(block).flatMap(({ text, line: rowLine }) => {
		const parts = text.split(SEPARATOR_PATTERN);
		if (parts.length === 2 || parts.length === 3) return [parts];
		context.report(rowLine, `Not a row: "${text}". Write A's side :: B's side, or aspect :: A's side :: B's side.`);
		return [];
	});
	if (rows.length === 0) {
		context.report(line, "This #vs has no rows. Write one per line below it, A's side :: B's side, and end with #vse.");
	}

	const hasAspects = rows.some((parts) => parts.length === 3);
	const header = (text: string) => `<th class="markdown-table-header markdown-vs-side" scope="col">${parseEscapedInline(text)}</th>`;
	const head =
		(hasAspects ? '<td class="markdown-table-header markdown-vs-corner"></td>' : "") +
		header(left) +
		header(right);
	const body = rows.map((parts) => {
		const [aspect, ...sides] = parts.length === 3 ? parts : [null, ...parts];
		const aspectCell = aspect === null ? (hasAspects ? '<td class="markdown-table-cell"></td>' : "") : `<th class="markdown-table-cell markdown-vs-aspect" scope="row">${parseEscapedInline(aspect ?? "")}</th>`;
		const cells = sides.map((side) => `<td class="markdown-table-cell">${parseEscapedInline(side ?? "")}</td>`);
		return `<tr class="markdown-table-row">${aspectCell}${cells.join("")}</tr>`;
	});
	const label = escapeHtml(`${toPlainText(left)} compared with ${toPlainText(right)}`);
	return (
		`<table class="markdown-table markdown-vs" aria-label="${label}"><thead><tr class="markdown-table-row">${head}</tr></thead>` +
		`<tbody>${body.join("")}</tbody></table>`
	);
}

/** `[A][B]` and what follows them, or null. The names may hold brackets. */
function readNames(text: string): [string, string, string] | null {
	const names: string[] = [];
	let rest = text;
	for (let i = 0; i < 2; i++) {
		const close = findClosing(rest, "[", "]");
		if (close === -1) return null;
		names.push(rest.slice(1, close).trim());
		rest = rest.slice(close + 1).trimStart();
	}
	const [left = "", right = ""] = names;
	return left && right ? [left, right, rest.trim()] : null;
}
