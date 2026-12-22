import type { SourceLines } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { parseTag } from "../../core/block-tags.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { splitArguments } from "../../core/math/expression.ts";

/** Between the parts of an entry, with a space on either side, so that `std::vector` stays one part. */
const SEPARATOR_PATTERN = /\s+::\s+/;
const DEFAULT_HEADINGS = ["Word", "Translation", "Example"] as const;

/**
 * The `#vocab word :: translation` lines that start at `start`: consecutive ones form one table.
 * A third part, `:: example`, adds a column. `#vocab(German, English)` on the first line names
 * the columns. `end` is the index of the first line after them.
 */
export function renderVocabularyRun(source: SourceLines, start: number, context: ConversionContext): { html: string; end: number } {
	const entries: string[][] = [];
	let headings: string[] | null = null;
	let end = start;
	for (; end < source.lines.length; end++) {
		const tag = parseTag(source.lines[end] ?? "");
		if (tag?.name !== "vocab") break;
		const line = source.firstLine + end;
		if (tag.options !== null) {
			if (end === start) headings = splitArguments(tag.options);
			else context.report(line, "Only the first #vocab line can name the columns, such as #vocab(German, English).");
		}
		const parts = tag.content.split(SEPARATOR_PATTERN);
		// The first line may only name the columns.
		if (tag.content === "" && end === start && headings) continue;
		if (parts.length === 2 || parts.length === 3) entries.push(parts);
		else context.report(line, `Not an entry: "${tag.content}". Write #vocab word :: translation, or word :: translation :: example.`);
	}

	const columns = Math.max(2, ...entries.map((parts) => parts.length));
	const names = Array.from({ length: columns }, (_, i) => headings?.[i] || DEFAULT_HEADINGS[i] || "");
	const head = names.map((name) => `<th class="markdown-table-header" scope="col">${parseEscapedInline(name)}</th>`);
	const rows = entries.map((parts) => {
		const cells = Array.from({ length: columns }, (_, i) => {
			const html = parseEscapedInline(parts[i] ?? "");
			return i === 0 ? `<th class="markdown-table-cell markdown-vocab-word" scope="row">${html}</th>` : `<td class="markdown-table-cell">${html}</td>`;
		});
		return `<tr class="markdown-table-row">${cells.join("")}</tr>`;
	});
	const html =
		`<table class="markdown-table markdown-vocab"><thead><tr class="markdown-table-row">${head.join("")}</tr></thead>` +
		`<tbody>${rows.join("")}</tbody></table>`;
	return { html, end };
}
