import { parseInline } from "../core/inline-parser.ts";
import { hidePipes, showPipes } from "./inline/math.ts";

/** A row of dashes, colons and whitespace between pipes, such as `| --- | :-: |`. */
const SEPARATOR_PATTERN = /^\s*\|[\s\-\|:]+\|\s*$/;

const TABLE_OPEN = '<table class="markdown-table">';

/** Closes a table that renderTableStart opened. */
export const TABLE_END: readonly string[] = ["</tbody>", "</table>"];

/** Any line that contains a pipe outside a formula. */
export function isTableRow(line: string): boolean {
	return hidePipes(line).includes("|");
}

export function isTableSeparator(line: string): boolean {
	return SEPARATOR_PATTERN.test(line);
}

/** The trimmed cell contents of a row. Empty cells are dropped, which also drops those outside the outer pipes. */
export function splitTableCells(line: string): string[] {
	return hidePipes(line)
		.split("|")
		.map((cell) => showPipes(cell.trim()))
		.filter((cell) => cell.length > 0);
}

/**
 * Opens a table whose first row is `line`, and renders that row. It is a header row
 * when `nextLine` is a separator. Close the table with TABLE_END.
 */
export function renderTableStart(line: string, nextLine: string): string[] {
	if (isTableSeparator(nextLine)) {
		return [TABLE_OPEN, "<thead>", renderTableRow(line, true), "</thead>", "<tbody>"];
	}
	return [TABLE_OPEN, "<tbody>", renderTableRow(line, false)];
}

export function renderTableRow(line: string, isHeader: boolean): string {
	const open = isHeader ? '<th class="markdown-table-header" scope="col">' : '<td class="markdown-table-cell">';
	const close = isHeader ? "</th>" : "</td>";
	const cells = splitTableCells(line).map((cell) => `${open}${parseInline(cell)}${close}`);
	return `<tr class="markdown-table-row">${cells.join("")}</tr>`;
}
