import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { splitSections } from "../../core/block-tags.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { joinHtml, renderBody, renderSection } from "../self-test/content.ts";
import { checkBox, renderBox } from "./box.ts";

/**
 * One `#ex[title] task` … `#exe` worked example. Like a question it can have a `#solution` and
 * `#step title` parts, but here they are open: the reader follows them instead of trying first.
 */
export function renderExample(block: Block, context: ConversionContext): string {
	const { body, sections } = splitSections(block);
	const parts = [renderSection({ ...block, ...body }, context)];

	let steps: string[] = [];
	const closeSteps = () => {
		if (steps.length > 0) parts.push(`<ol class="markdown-example-steps">${steps.join("")}</ol>`);
		steps = [];
	};
	for (const section of sections) {
		if (section.tag.name === "step") {
			const { content } = section.tag;
			const title = content && `<p class="markdown-example-step-title">${parseEscapedInline(content)}</p>`;
			steps.push(`<li class="markdown-example-step"><div class="markdown-flow">${joinHtml([title, renderBody(section, context)])}</div></li>`);
		} else {
			closeSteps();
			parts.push(`<p class="markdown-example-solution">Solution</p>`, renderSection(section, context));
		}
	}
	closeSteps();

	const content = joinHtml(parts);
	checkBox(block, content, context);
	return renderBox("ex", content, { title: block.tag.title });
}
