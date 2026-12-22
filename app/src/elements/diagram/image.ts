import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { sanitizeSvg } from "../../core/diagram/sanitize-svg.ts";
import { escapeHtml } from "../../core/escape.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { toPlainText } from "../../core/plain-text.ts";
import { renderFramed } from "../frame.ts";
import { renderSection } from "../self-test/content.ts";

/* #svg and #fig: a drawing of the author's own, and a frame for any content. */

/**
 * `#svg[title](description)` … `#svge`: the source of an SVG image. Only shapes, text and colors are
 * kept. The description is for those who cannot see it; a `<title>` in the drawing does the same.
 */
export function renderRawSvg(block: Block, context: ConversionContext): string {
	return renderFramed("svg", block, context, () => {
		const { title, options, content } = block.tag;
		const image = sanitizeSvg([content, ...block.lines].join("\n"), `md-svg-${context.svgCount++}-`);
		if (image.removed.length > 0) context.report(block.line, `Left out of this #svg: ${image.removed.join(", ")}. Only shapes, text and colors are possible.`);

		const description = options || image.title || (title && toPlainText(title));
		if (!description) context.report(block.line, "This #svg has no description. Write #svg(What it shows).");
		return `<svg class="markdown-figure markdown-svg"${image.attributes} role="img" aria-label="${escapeHtml(description || "Drawing")}">${image.content}</svg>`;
	});
}

/** `#fig[caption]` … `#fige`: any markdown, with a number and a caption below it. */
export function renderFigure(block: Block, context: ConversionContext): string {
	const { title } = block.tag;
	// Counted first: figures inside this one come after it.
	const number = ++context.figureCount;
	const content = renderSection(block, context);
	if (content === "") context.report(block.line, "This #fig is empty. Write its content on the same line, or below it and end with #fige.");
	if (!title) context.report(block.line, "This #fig has no caption. Write #fig[Caption].");
	return (
		`<figure class="markdown-numbered-figure"><div class="markdown-numbered-figure-content markdown-flow">${content}</div>` +
		`<figcaption class="markdown-caption"><span class="markdown-caption-number">Figure ${number}</span>${title ? ` ${parseEscapedInline(title)}` : ""}</figcaption></figure>`
	);
}
