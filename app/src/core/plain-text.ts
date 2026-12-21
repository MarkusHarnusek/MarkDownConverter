import { BLANK_PATTERN } from "../elements/inline/blank.ts";
import { IMAGE_PATTERN } from "../elements/inline/image.ts";
import { LINK_PATTERN } from "../elements/inline/link.ts";
import { removeNoteLinks } from "../elements/inline/note-link.ts";
import { unescapeHtml } from "./escape.ts";

/**
 * Removes what cannot be inside a link from inline markdown: links and images become their text,
 * and blanks stay hidden. Other markdown is kept.
 */
export function removeLinks(markdown: string): string {
	return removeNoteLinks(markdown)
		.replace(IMAGE_PATTERN, "$1")
		.replace(LINK_PATTERN, "$1")
		.replace(BLANK_PATTERN, (match, answer: string | undefined) => (answer === undefined ? match : "____"));
}

/** The text of inline markdown, without its markup. It is not escaped. */
export function toPlainText(markdown: string): string {
	const text = removeLinks(markdown)
		.replace(/~~(.*?)~~/g, "$1")
		.replace(/\*\*(.*?)\*\*/g, "$1")
		.replace(/\*(.*?)\*/g, "$1")
		.replace(/`(.*?)`/g, "$1");
	return unescapeHtml(text).trim();
}
