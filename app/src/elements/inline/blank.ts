import { getMainAnswer } from "../../core/answer.ts";
import { onAction } from "../self-test/action.ts";

/**
 * `{{answer}}`. Braces inside end the match, so a C initializer such as `{{1, 2}, {3, 4}}` is
 * not a blank. Inline code is matched first, to leave it alone.
 */
export const BLANK_PATTERN = /`[^`]*`|\{\{([^{}]+)\}\}/g;

/**
 * A blank in normal text: a button that shows its answer. In a question, blanks are typed
 * instead: elements/self-test/blanks.ts takes them out before this rule runs.
 */
export function renderBlanks(text: string): string {
	return text.replace(BLANK_PATTERN, (match, answer: string | undefined) => {
		if (answer === undefined) return match;
		// The text may be escaped already. The `;` of an entity does not separate alternatives.
		const shown = getMainAnswer(answer.replace(/(&#?\w+);/g, "$1\uE000")).replaceAll("\uE000", ";");
		return (
			`<button type="button" class="markdown-blank" aria-expanded="false" ${onAction("click", "reveal-blank")}>` +
			`<span class="markdown-visually-hidden">Show the hidden answer</span>` +
			`<span class="markdown-blank-answer" aria-hidden="true">${shown}</span></button>`
		);
	});
}
