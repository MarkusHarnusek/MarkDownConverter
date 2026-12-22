/** Escapes the HTML special characters `& < > " '`. */
export function escapeHtml(text: string): string {
	return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

/**
 * Also escapes what the inline rules that run later would change (`*`, `~`, `` ` ``, `^`, `=`,
 * brackets), and the colon, at which the markers of message blocks are split.
 */
export function escapeFully(text: string): string {
	return escapeHtml(text).replace(/[*~`:^=[\]{}]/g, (character) => `&#${character.charCodeAt(0)};`);
}

const ENTITIES: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"' };

/** Undoes escapeHtml, and other numeric entities such as `&#42;`. */
export function unescapeHtml(text: string): string {
	return text.replace(/&(?:#(\d{1,5})|(amp|lt|gt|quot));/g, (_match, code: string | undefined, name: string | undefined) =>
		code === undefined ? (ENTITIES[name ?? ""] ?? "") : String.fromCodePoint(Number(code)),
	);
}
