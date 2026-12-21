import type { BlockTag } from "../../core/block-tags.ts";
import type { ConversionContext, HeadingSource } from "../../core/conversion-context.ts";
import { parseEscapedInline, parseInline } from "../../core/inline-parser.ts";
import { removeLinks, toPlainText } from "../../core/plain-text.ts";
import { renderBox } from "./box.ts";
import { getDefinitionId } from "./notes.ts";

/*
 * The elements that list what is elsewhere on the page. What they list can come after them, so
 * they are rendered last: block-parser.ts defers them.
 */

/** `3`, or a range such as `2-3`. */
const LEVELS_PATTERN = /^([1-6])(?:\s*[-–]\s*([1-6]))?$/;

/** `#toc[title](levels)`: the headings as nested links. `(3)` lists levels 1 to 3, `(2-3)` only 2 and 3. */
export function renderToc({ title, options }: BlockTag, line: number, context: ConversionContext): string {
	const [first, last] = readLevels(options, line, context);
	const headings = context.headings
		.map((heading, id) => ({ ...heading, id }))
		.filter(({ level }) => level >= first && level <= last);
	if (headings.length === 0) {
		context.report(line, "There are no headings for this #toc to list.");
		return "";
	}
	return renderBox("toc", renderTocList(headings), { title, element: "nav", attributes: 'aria-label="Contents"' });
}

function readLevels(options: string | null, line: number, context: ConversionContext): [first: number, last: number] {
	if (options === null) return [1, 6];
	const [, from, to] = LEVELS_PATTERN.exec(options) ?? [];
	const first = to === undefined ? 1 : Number(from);
	const last = Number(to ?? from);
	if (first <= last) return [first, last];
	context.report(line, `"${options}" is not a range of heading levels, such as #toc(3) or #toc(2-3).`);
	return [1, 6];
}

/** A heading goes under the closest one above it with a lower level, so skipped levels add no empty steps. */
function renderTocList(headings: readonly (HeadingSource & { id: number })[]): string {
	let html = "";
	/** The level of the last heading in each open list, from the outside in. */
	const levels: number[] = [];
	for (const { id, level, markdown } of headings) {
		// The outermost list stays open: a page may start with a lower heading than it goes on with.
		while (levels.length > 1 && (levels.at(-2) ?? 0) >= level) {
			html += "</li></ul>";
			levels.pop();
		}
		const current = levels.at(-1);
		if (current === undefined || current < level) {
			html += '<ul class="markdown-toc-list">';
			levels.push(level);
		} else {
			html += "</li>";
			levels[levels.length - 1] = level;
		}
		html += `<li><a href="#${id}" class="markdown-toc-link">${parseInline(removeLinks(markdown))}</a>`;
	}
	return html + "</li></ul>".repeat(levels.length);
}

/** `#glossary[title]`: every `#def` of the page in alphabetical order, linked to its box. */
export function renderGlossary({ title }: BlockTag, line: number, context: ConversionContext): string {
	const entries = context.definitions
		.map(({ term, meaning }, index) => ({ term, meaning, index, key: toPlainText(term) }))
		.sort((a, b) => a.key.localeCompare(b.key));
	if (entries.length === 0) {
		context.report(line, "There are no #def[Term] definitions for this #glossary to list.");
		return "";
	}
	const items = entries.map(
		({ term, meaning, index }) =>
			`<div class="markdown-glossary-entry"><dt><a href="#${getDefinitionId(index)}" class="markdown-link">${parseEscapedInline(removeLinks(term))}</a></dt>` +
			`<dd>${parseEscapedInline(meaning)}</dd></div>`,
	);
	return renderBox("glossary", `<dl class="markdown-glossary">${items.join("")}</dl>`, { title });
}
