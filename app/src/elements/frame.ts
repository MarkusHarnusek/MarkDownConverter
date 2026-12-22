import type { Block, Section } from "../core/block-tags.ts";
import type { ConversionContext } from "../core/conversion-context.ts";
import type { BoxName } from "./knowledge/box.ts";
import { escapeHtml } from "../core/escape.ts";
import { ICONS } from "../core/icons.ts";
import { SourceError } from "../core/source-error.ts";
import { renderBox } from "./knowledge/box.ts";
import { contentLines } from "./self-test/answers.ts";

/*
 * What the elements whose lines are not markdown share: math and diagrams. With a `[title]`, each is
 * a structure box like `#def`; without one, it stands on its own. A mistake is shown in the place of
 * what it breaks, and reported.
 */

/** Renders an element. What `render` returns is shown, and what it throws. */
export function renderFramed(name: BoxName, { tag, line }: Section, context: ConversionContext, render: () => string): string {
	let content: string;
	try {
		content = `<div class="markdown-centered">${render()}</div>`;
	} catch (error) {
		if (!(error instanceof SourceError)) throw error;
		context.report(error.line ?? line, error.message);
		content = renderErrorMessage(error.message);
	}
	return tag.title ? renderBox(name, content, { title: tag.title }) : content;
}

/** Looks like a message block, for an element that cannot be shown. */
function renderErrorMessage(message: string): string {
	return (
		`<div class="markdown-message markdown-negative"><p class="markdown-message-heading">${ICONS.negative}<span>This cannot be shown</span></p>` +
		`<p class="markdown-message-body">${escapeHtml(message)}</p></div>`
	);
}

/** The text on the tag line, and the lines below it that are not blank. */
export function readLines(block: Block): { text: string; line: number }[] {
	const { content } = block.tag;
	return [...(content ? [{ text: content, line: block.line }] : []), ...contentLines(block)];
}

/** The same, with how far each line is indented. The text on the tag line is not. */
export function readIndentedLines(block: Block): { text: string; line: number; indent: number }[] {
	const { content } = block.tag;
	const lines = block.lines.map((text, i) => {
		const [space = ""] = /^\s*/.exec(text) ?? [];
		return { text: text.trim(), line: block.firstLine + i, indent: space.replaceAll("\t", "    ").length };
	});
	return [...(content ? [{ text: content, line: block.line, indent: 0 }] : []), ...lines.filter(({ text }) => text !== "")];
}
