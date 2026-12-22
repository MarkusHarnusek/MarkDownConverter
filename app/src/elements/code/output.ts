import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { trimBlankLines } from "../../core/block-tags.ts";
import { escapeHtml } from "../../core/escape.ts";

/**
 * `#out`: what a program prints, as written. Right below a `#codefs` block, the stylesheet joins
 * the two. One line needs no end tag: `#out Hello, World!`.
 */
export function renderOutput(block: Block, context: ConversionContext): string {
	const { tag, line } = block;
	if (tag.options !== null) {
		context.report(line, `#out takes no options. Put a space before "(" to make it part of the output.`);
	}
	const { lines } = trimBlankLines({ lines: [...(tag.content ? [tag.content] : []), ...block.lines], firstLine: line });
	if (lines.length === 0) {
		context.report(line, "This #out is empty. Write the output on the same line, or below it and end with #oute.");
	}
	return (
		`<div class="markdown-code-output"><p class="markdown-code-output-heading">Output</p>` +
		`<pre class="markdown-code-output-content">${escapeHtml(lines.join("\n"))}</pre></div>`
	);
}
