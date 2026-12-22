import { removeAbbreviations } from "../elements/inline/abbreviation.ts";
import { removeBadges } from "../elements/inline/badge.ts";
import { BLANK_PATTERN } from "../elements/inline/blank.ts";
import { removeFootnotes } from "../elements/inline/footnote.ts";
import { removeHighlights } from "../elements/inline/highlight.ts";
import { IMAGE_PATTERN } from "../elements/inline/image.ts";
import { removeKeys } from "../elements/inline/keys.ts";
import { LINK_PATTERN } from "../elements/inline/link.ts";
import { mathToText, protectMath } from "../elements/inline/math.ts";
import { removeNoteLinks } from "../elements/inline/note-link.ts";
import { removeScripts } from "../elements/inline/script.ts";
import { unescapeHtml } from "./escape.ts";

/**
 * Removes what cannot be inside a link from inline markdown: links and images become their text,
 * blanks stay hidden, and footnotes are left out. Other markdown is kept.
 */
export function removeLinks(markdown: string): string {
	const math = protectMath(markdown, (source) => source);
	const text = removeNoteLinks(removeFootnotes(math.text))
		.replace(IMAGE_PATTERN, "$1")
		.replace(LINK_PATTERN, "$1")
		.replace(BLANK_PATTERN, (match, answer: string | undefined) => (answer === undefined ? match : "____"));
	return math.restore(text);
}

/** The text of inline markdown, without its markup. It is not escaped. Formulas stay LaTeX. */
export function toPlainText(markdown: string): string {
	const math = protectMath(removeLinks(markdown), mathToText);
	const text = removeScripts(removeHighlights(removeTags(math.text)).replace(/~~(.*?)~~/g, "$1"))
		.replace(/\*\*(.*?)\*\*/g, "$1")
		.replace(/\*(.*?)\*/g, "$1")
		.replace(/`(.*?)`/g, "$1");
	return math.restore(unescapeHtml(text)).trim();
}

/** Badges are left out; key caps and abbreviations become their text. */
function removeTags(markdown: string): string {
	return removeAbbreviations(removeKeys(removeBadges(markdown)));
}
