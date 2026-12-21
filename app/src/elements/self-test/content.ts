import type { Section, SourceLines } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { trimBlankLines } from "../../core/block-tags.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";

/** Converts the markdown in a block. "" when there is only blank space. */
export function renderBody(source: SourceLines, context: ConversionContext): string {
	const content = trimBlankLines(source);
	return content.lines.length > 0 ? context.renderBlocks(content) : "";
}

/** The text on a section's tag line, then the markdown below it. HTML on the tag line is shown as text. */
export function renderSection(section: Section, context: ConversionContext): string {
	const { content } = section.tag;
	const firstLine = content && `<p class="markdown-paragraph">${parseEscapedInline(content)}</p>`;
	return joinHtml([firstLine, renderBody(section, context)]);
}

/** Collapsible content: a native `<details>`, so it opens with the keyboard and needs no script. */
export function renderDisclosure(label: string, content: string, className: string, attributes = ""): string {
	const extra = attributes && ` ${attributes}`;
	return (
		`<details class="markdown-disclosure ${className}"${extra}>` +
		`<summary class="markdown-disclosure-summary"><span class="markdown-disclosure-label">${label}</span></summary>` +
		`<div class="markdown-disclosure-content markdown-flow">${content}</div>` +
		`</details>`
	);
}

/** Joins pieces of HTML, leaving out the empty ones. */
export function joinHtml(parts: readonly string[]): string {
	return parts.filter((html) => html !== "").join("\n");
}
