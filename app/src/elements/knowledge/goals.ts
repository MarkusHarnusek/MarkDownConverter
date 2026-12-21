import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { onAction } from "../self-test/action.ts";
import { contentLines } from "../self-test/answers.ts";
import { checkBox, renderBox } from "./box.ts";

/** A goal, with an optional list marker and an optional `[ ]` or `[x]`. */
const GOAL_PATTERN = /^(?:(?:[-*+]|\d+\.)\s+)?(?:\[([ xX]?)\]\s+)?(.+)$/;

/**
 * One `#goals[title]` … `#goalse` checklist: every line is a goal. Checking one calls the host's
 * `onGoalChecked`, which can save it.
 */
export function renderGoals(block: Block, context: ConversionContext): string {
	const lines = contentLines(block).map(({ text }) => text);
	if (block.tag.content) lines.unshift(block.tag.content);

	const items = lines.map((line) => {
		const [, mark = "", text = line] = GOAL_PATTERN.exec(line) ?? [];
		const checked = mark.toLowerCase() === "x";
		const index = context.goals.length;
		context.goals.push({ text, checked });
		return (
			`<li><label class="markdown-goal"><input type="checkbox" class="markdown-option-input" data-goal-index="${index}"` +
			`${checked ? " checked" : ""} autocomplete="off" ${onAction("input", "check-goal")}>` +
			`<span class="markdown-goal-text">${parseEscapedInline(text)}</span></label></li>`
		);
	});

	const content = items.length > 0 ? `<ul class="markdown-goals">${items.join("")}</ul>` : "";
	checkBox(block, content, context);
	return renderBox("goals", content, { title: block.tag.title });
}
