import { colorClass, findColor } from "../../core/colors.ts";
import { escapeFully } from "../../core/escape.ts";
import { splitArguments } from "../../core/math/expression.ts";
import { inlineIssueAttributes } from "../math/error.ts";
import { replaceInlineTag } from "./inline-tag.ts";

/**
 * `#badge(exam-relevant)` or `#badge(exam-relevant, red)`: a colored tag. With more than one
 * argument, the last is the color; without one, or with an unknown one, it is gray.
 */
export function renderBadges(text: string): string {
	return replaceInlineTag(text, "badge", (inner, source) => {
		const parts = splitArguments(inner);
		const label = (parts.length > 1 ? parts.slice(0, -1) : parts).join(", ");
		if (label === "") return null;
		const { color, problem } = parts.length > 1 ? findColor(parts.at(-1) ?? "", "gray") : { color: "gray" as const, problem: null };
		const issue = problem ? ` ${inlineIssueAttributes(source, problem)}` : "";
		return `<span class="markdown-badge ${colorClass(color)}"${issue}>${escapeFully(label)}</span>`;
	});
}

/** Badges label what is around them, so plain text, such as a heading's, leaves them out. */
export function removeBadges(text: string): string {
	return replaceInlineTag(text, "badge", () => "");
}
