/*
 * Inline code is matched first, to leave it alone, and so are HTML tags: the links that other rules
 * made can contain these characters. There is no space inside, so "~5 to ~10" stays text.
 */
const SUBSCRIPT_PATTERN = /`[^`]*`|<[^<>]*>|~([^\s~]+)~/g;
const SUPERSCRIPT_PATTERN = /`[^`]*`|<[^<>]*>|\^([^\s^]+)\^/g;

/** `H~2~O`. Runs after renderStrikethrough, which takes the double tildes. */
export function renderSubscript(text: string): string {
	return text.replace(SUBSCRIPT_PATTERN, (match, content: string | undefined) =>
		content === undefined ? match : `<sub class="markdown-subscript">${content}</sub>`,
	);
}

/** `x^2^` */
export function renderSuperscript(text: string): string {
	return text.replace(SUPERSCRIPT_PATTERN, (match, content: string | undefined) =>
		content === undefined ? match : `<sup class="markdown-superscript">${content}</sup>`,
	);
}

/** Removes the marks, and keeps the text. */
export function removeScripts(text: string): string {
	return text.replace(SUBSCRIPT_PATTERN, (match, content?: string) => content ?? match).replace(SUPERSCRIPT_PATTERN, (match, content?: string) => content ?? match);
}
