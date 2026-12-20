import { parseInline } from "../core/inline-parser.ts";

/** What a blank line renders as. On purpose: it lets authors control spacing. */
export const LINE_BREAK = "<br>";

export function isBlankLine(line: string): boolean {
	return line.trim() === "";
}

export function renderParagraph(line: string): string {
	return `<p class="markdown-paragraph">${parseInline(line)}</p>`;
}
