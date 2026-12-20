import type { InlineRule } from "../types/index.ts";
import { renderBold, renderItalic, renderStrikethrough } from "../elements/inline/emphasis.ts";
import { renderImages } from "../elements/inline/image.ts";
import { renderInlineCode } from "../elements/inline/inline-code.ts";
import { renderButtonLinks, renderLinks } from "../elements/inline/link.ts";

/**
 * Applied in this order, each to the output of the one before. The order matters: images
 * contain link syntax, button links contain link syntax, and bold contains italic syntax.
 */
const INLINE_RULES: readonly InlineRule[] = [
	renderImages,
	renderButtonLinks,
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
