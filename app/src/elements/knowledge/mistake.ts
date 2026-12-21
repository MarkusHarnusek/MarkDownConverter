import type { Block, Section } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { splitSections } from "../../core/block-tags.ts";
import { ICONS } from "../../core/icons.ts";
import { splitPair } from "../self-test/answers.ts";
import { joinHtml, renderBody, renderSection } from "../self-test/content.ts";
import { checkBox, renderBox } from "./box.ts";

/**
 * A common mistake: `#mistake[title] wrong :: right` on one line, or `#mistake[title]` with any
 * markdown below `#wrong` and `#right`, and the reason below `#explain`, ended by `#mistakee`.
 */
export function renderMistake(block: Block, context: ConversionContext): string {
	const { body, sections } = splitSections(block);
	const find = (name: string) => sections.filter(({ tag }) => tag.name === name);
	const wrong = find("wrong");
	const right = find("right");

	const pair = wrong.length + right.length === 0 ? splitPair(block.tag.content) : null;
	if (pair) {
		const toSection = (content: string): Section => ({ ...block, tag: { ...block.tag, content }, lines: [] });
		wrong.push(toSection(pair.left));
		right.push(toSection(pair.right));
	}

	const intro = pair ? "" : renderSection({ ...block, ...body }, context);
	const sides = joinHtml([renderSide("negative", "Wrong", wrong, context), renderSide("positive", "Right", right, context)]);
	const content = joinHtml([
		intro,
		sides && `<div class="markdown-comparison">${sides}</div>`,
		// With the pair on the tag line, the lines below it explain it.
		pair ? renderBody(body, context) : "",
		...find("explain").map((section) => renderSection(section, context)),
	]);

	checkBox(block, content, context);
	if (content !== "" && (wrong.length === 0 || right.length === 0)) {
		context.report(block.line, "This #mistake needs both versions: #mistake wrong :: right, or a #wrong and a #right part.");
	}
	return renderBox("mistake", content, { title: block.tag.title });
}

/** Looks like a message block, so wrong and right have the colors and icons they have there. */
function renderSide(type: "negative" | "positive", label: string, sections: readonly Section[], context: ConversionContext): string {
	if (sections.length === 0) return "";
	const content = joinHtml(sections.map((section) => renderSection(section, context)));
	return (
		`<div class="markdown-message markdown-${type}"><p class="markdown-message-heading">${ICONS[type]}<span>${label}</span></p>` +
		`<div class="markdown-flow">${content}</div></div>`
	);
}
