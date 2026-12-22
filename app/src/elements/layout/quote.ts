import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { renderSection } from "../self-test/content.ts";

/**
 * `#quote[Author] text` on one line, or `#quote[Author]` with any markdown below it, ended by
 * `#quotee`. `#quote[Author](Work)` also names where it is from. Both are optional.
 */
export function renderQuote(block: Block, context: ConversionContext): string {
	const { title: author, options: work } = block.tag;
	const content = renderSection(block, context);
	if (content === "") {
		context.report(block.line, "This #quote is empty. Write the quotation on the same line, or below it and end with #quotee.");
	}
	const workHtml = work ? `<cite class="markdown-quote-work">${parseEscapedInline(work)}</cite>` : "";
	const source = [author ? parseEscapedInline(author) : "", workHtml].filter((html) => html !== "").join(", ");
	const caption = source && `<figcaption class="markdown-quote-caption">— ${source}</figcaption>`;
	return `<figure class="markdown-quote"><blockquote class="markdown-quote-text markdown-flow">${content}</blockquote>${caption}</figure>`;
}
