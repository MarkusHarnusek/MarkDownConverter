import { colorClass, findColor } from "../../core/colors.ts";
import { inlineIssueAttributes } from "../math/error.ts";

/*
 * `==text==`, or `==text=={red}` in another color than yellow. Inline code and HTML tags are
 * matched first, to leave them alone. There is no space inside, so `a == b` stays text.
 */
const HIGHLIGHT_PATTERN = /`[^`]*`|<[^<>]*>|==(?=[^\s=])(.*?[^\s=])==(?:\{([^{}\s]+)\})?/g;

export function renderHighlights(text: string): string {
	return text.replace(HIGHLIGHT_PATTERN, (match, content: string | undefined, name: string | undefined) => {
		if (content === undefined) return match;
		const { color, problem } = name === undefined ? { color: "yellow" as const, problem: null } : findColor(name, "yellow");
		// The text may hold HTML by now: the color is what to look for in the source.
		const issue = problem ? ` ${inlineIssueAttributes(`=={${name}}`, problem)}` : "";
		return `<mark class="markdown-highlight ${colorClass(color)}"${issue}>${content}</mark>`;
	});
}

export function removeHighlights(text: string): string {
	return text.replace(HIGHLIGHT_PATTERN, (match, content: string | undefined) => content ?? match);
}
