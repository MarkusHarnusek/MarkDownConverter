import { findClosing } from "../../core/brackets.ts";
import { unescapeHtml } from "../../core/escape.ts";

/** The tags that can be anywhere in a line of text: in a sentence, a heading or a list item. */
export type InlineTagName = "badge" | "kbd" | "abbr";

/**
 * Replaces each `#name(…)` in a line with what `render` returns for it. The brackets may hold
 * brackets. Inline code and HTML tags are skipped, so a tag in them stays text. `render` gets what
 * is in the brackets and the tag as written, both unescaped, and returns null to leave it as it is.
 */
export function replaceInlineTag(text: string, name: InlineTagName, render: (inner: string, source: string) => string | null): string {
	const pattern = new RegExp(String.raw`\`[^\`]*\`|<[^<>]*>|#${name}(?=\()`, "g");
	let result = "";
	let done = 0;
	for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
		if (!match[0].startsWith("#")) continue;
		const open = match.index + match[0].length;
		const close = findClosing(text.slice(open), "(", ")");
		if (close === -1) continue;
		const end = open + close + 1;
		const html = render(unescapeHtml(text.slice(open + 1, end - 1)), unescapeHtml(text.slice(match.index, end)));
		if (html === null) continue;
		result += text.slice(done, match.index) + html;
		done = end;
		pattern.lastIndex = end;
	}
	return result + text.slice(done);
}
