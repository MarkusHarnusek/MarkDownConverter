import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { splitSections } from "../../core/block-tags.ts";
import { renderSection } from "../self-test/content.ts";

/**
 * `#cols` … `#colse`: columns side by side, each any markdown. `#col` starts the next column; what
 * comes before the first one is a column too. `#cols(2:1)` gives the columns these widths. On a
 * narrow screen, the stylesheet puts them below each other.
 */
export function renderColumns(block: Block, context: ConversionContext): string {
	const { body, sections } = splitSections(block);
	const columns = [renderSection({ ...block, ...body }, context), ...sections.map((section) => renderSection(section, context))].filter(
		(html) => html !== "",
	);
	if (columns.length < 2) {
		context.report(block.line, "Columns need at least two parts: start each one after the first with #col.");
	}

	const widths = parseWidths(block.tag.options, columns.length, (message) => context.report(block.line, message));
	const style = widths ? ` style="--md-columns: ${widths.map((width) => `minmax(0, ${width}fr)`).join(" ")}"` : "";
	const items = columns.map((html) => `<div class="markdown-column markdown-flow">${html}</div>`);
	return `<div class="markdown-columns"${style}>${items.join("")}</div>`;
}

/** `2:1`, or `2, 1`: one positive number per column. */
function parseWidths(options: string | null, count: number, report: (message: string) => void): number[] | null {
	if (options === null) return null;
	const widths = options.split(/\s*[:,]\s*|\s+/).filter((part) => part !== "").map(Number);
	if (widths.length !== count || widths.some((width) => !(width > 0))) {
		report(`#cols(${options}): give one width per column, such as #cols(${Array.from({ length: count }, (_, i) => (i === 0 ? 2 : 1)).join(":")}).`);
		return null;
	}
	return widths;
}
