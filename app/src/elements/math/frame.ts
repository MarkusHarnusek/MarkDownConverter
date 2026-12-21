import type { Block, Section } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import type { BoxName } from "../knowledge/box.ts";
import { escapeHtml } from "../../core/escape.ts";
import { ICONS } from "../../core/icons.ts";
import { latexToMathml } from "../../core/math/latex.ts";
import { MathError } from "../../core/math/math-error.ts";
import { renderBox } from "../knowledge/box.ts";
import { contentLines } from "../self-test/answers.ts";
import { renderFormulaError } from "./error.ts";

/*
 * What the math elements share. With a `[title]`, each is a structure box like `#def`; without
 * one, it stands on its own. A mistake is shown in the place of what it breaks, and reported.
 */

/** Renders an element. What `render` returns is shown, and what it throws. */
export function renderMath(name: BoxName, { tag, line }: Section, context: ConversionContext, render: () => string): string {
	let content: string;
	try {
		content = `<div class="markdown-math-block">${render()}</div>`;
	} catch (error) {
		if (!(error instanceof MathError)) throw error;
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

/** One formula of an element that has several, so that a mistake in it leaves the others alone. */
export function renderPart(latex: string, line: number, context: ConversionContext): string {
	try {
		return latexToMathml(latex, "display");
	} catch (error) {
		if (!(error instanceof MathError)) throw error;
		context.report(line, error.message);
		return renderFormulaError(latex, error.message);
	}
}

/** The text on the tag line, and the lines below it that are not blank. */
export function readLines(block: Block): { text: string; line: number }[] {
	const { content } = block.tag;
	return [...(content ? [{ text: content, line: block.line }] : []), ...contentLines(block)];
}
