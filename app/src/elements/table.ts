import { parseInline } from "../core/inline-parser.ts";

/** A row of dashes, colons and whitespace between pipes, such as `| --- | :-: |`. */
const SEPARATOR_PATTERN = /^\s*\|[\s\-\|:]+\|\s*$/;

const TABLE_OPEN = '<table class="markdown-table">';

/** Closes a table that renderTableStart opened. */
export const TABLE_END: readonly string[] = ["</tbody>", "</table>"];

/** Any line that contains a pipe. */
export function isTableRow(line: string): boolean {
	return line.includes("|");
}

export function isTableSeparator(line: string): boolean {
	return SEPARATOR_PATTERN.test(line);
}

/** The trimmed cell contents of a row. Empty cells are dropped, which also drops those outside the outer pipes. */
export function splitTableCells(line: string): string[] {
	return line
		.split("|")
		.map((cell) => cell.trim())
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
	const tag = isHeader ? "th" : "td";
	const className = isHeader ? "markdown-table-header" : "markdown-table-cell";
	const cells = splitTableCells(line).map((cell) => `<${tag} class="${className}">${parseInline(cell)}</${tag}>`);
	return `<tr class="markdown-table-row">${cells.join("")}</tr>`;
}
