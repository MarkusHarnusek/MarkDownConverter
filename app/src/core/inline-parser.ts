import type { InlineRule } from "../types/index.ts";
import { escapeHtml } from "./escape.ts";
import { renderBlanks } from "../elements/inline/blank.ts";
import { renderBold, renderItalic, renderStrikethrough } from "../elements/inline/emphasis.ts";
import { renderImages } from "../elements/inline/image.ts";
import { renderInlineCode } from "../elements/inline/inline-code.ts";
import { renderLinks } from "../elements/inline/link.ts";
import { renderNoteLinks } from "../elements/inline/note-link.ts";

/**
 * Applied in this order, each to the output of the one before. The order matters: blanks must
 * leave inline code alone, note links can be the target of a link, images contain link syntax,
 * and bold contains italic syntax.
 */
const INLINE_RULES: readonly InlineRule[] = [
	renderBlanks,
	renderNoteLinks,
	renderImages,
	renderLinks,
	renderStrikethrough,
	renderBold,
	renderItalic,
	renderInlineCode,
];

/** Converts the inline markdown in a line of text (bold, italic, links, images…) into HTML. */
export function parseInline(text: string): string {
	return INLINE_RULES.reduce((html, rule) => rule(html), text);
}

/** Like parseInline, but HTML in the text is shown as text. */
export function parseEscapedInline(text: string): string {
	return parseInline(escapeHtml(text));
}
