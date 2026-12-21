import { parseInline } from "../core/inline-parser.ts";

/** `#` to `######`, then whitespace. */
const HEADING_PATTERN = /^(#{1,6})\s/;

export function isHeading(line: string): boolean {
	return HEADING_PATTERN.test(line);
}

/**
 * Renders a line that passes isHeading. `addHeading` registers it, and returns its id: its
 * position in the document.
 */
export function renderHeading(line: string, addHeading: (level: number, markdown: string) => number): string {
	const [prefix = "", hashes = ""] = HEADING_PATTERN.exec(line) ?? [];
	const level = hashes.length;
	const content = line.slice(prefix.length);
	const id = addHeading(level, content);
	return `<h${level} id="${id}" class="markdown-heading">${parseInline(content)}</h${level}>`;
}
