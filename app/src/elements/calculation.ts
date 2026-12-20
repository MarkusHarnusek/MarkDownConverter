import { escapeHtml } from "../core/escape.ts";

/** A line that starts with `#cal` opens or closes a calculation block. */
const DELIMITER_PATTERN = /^#cal/;

export function isCalculationDelimiter(line: string): boolean {
	return DELIMITER_PATTERN.test(line);
}

/** `lines` are raw: they are escaped here. */
export function renderCalculation(lines: readonly string[]): string {
	return `<div class="markdown-calculation">${lines.map(escapeHtml).join("<br>")}</div>`;
}
