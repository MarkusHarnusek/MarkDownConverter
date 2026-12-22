import type { InlineRule } from "../types/index.ts";
import { escapeHtml } from "./escape.ts";
import { renderAbbreviations } from "../elements/inline/abbreviation.ts";
import { renderBadges } from "../elements/inline/badge.ts";
import { renderBlanks } from "../elements/inline/blank.ts";
import { renderBold, renderItalic, renderStrikethrough } from "../elements/inline/emphasis.ts";
import { renderFootnotes } from "../elements/inline/footnote.ts";
import { renderHighlights } from "../elements/inline/highlight.ts";
import { renderImages } from "../elements/inline/image.ts";
import { renderInlineCode } from "../elements/inline/inline-code.ts";
import { renderKeys } from "../elements/inline/keys.ts";
import { renderLinks } from "../elements/inline/link.ts";
import { protectMath, renderInlineMath } from "../elements/inline/math.ts";
import { renderNoteLinks } from "../elements/inline/note-link.ts";
import { renderSubscript, renderSuperscript } from "../elements/inline/script.ts";

/**
 * Applied in this order, each to the output of the one before. The order matters: blanks must
 * leave inline code alone, note links can be the target of a link, the text of `#badge`, `#kbd`
 * and `#abbr` is literal, footnotes contain links, images contain link syntax, strikethrough
 * contains subscript syntax, a footnote's `^[` is not superscript, and bold contains italic
 * syntax. Formulas are put aside before all of them, so that no rule changes what is in one.
 */
const INLINE_RULES: readonly InlineRule[] = [
	renderBlanks,
	renderNoteLinks,
	renderBadges,
	renderKeys,
	renderAbbreviations,
	renderFootnotes,
	renderImages,
	renderLinks,
	renderStrikethrough,
	renderSubscript,
	renderSuperscript,
	renderHighlights,
	renderBold,
	renderItalic,
	renderInlineCode,
];

/** Converts the inline markdown in a line of text (bold, italic, links, images…) into HTML. */
export function parseInline(text: string): string {
	const math = protectMath(text, renderInlineMath);
	return math.restore(INLINE_RULES.reduce((html, rule) => rule(html), math.text));
}

/** Like parseInline, but HTML in the text is shown as text. */
export function parseEscapedInline(text: string): string {
	return parseInline(escapeHtml(text));
}
