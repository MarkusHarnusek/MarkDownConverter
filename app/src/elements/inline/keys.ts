import { escapeFully } from "../../core/escape.ts";
import { replaceInlineTag } from "./inline-tag.ts";

/** One key, then a `+` or the end. A `+` on its own is the plus key, as in `Ctrl++`. */
const KEY_PATTERN = /\s*(\+|[^+]+?)\s*(?:\+|$)/g;

/** The keys of a combination, such as `Ctrl+Shift+P`. */
function splitKeys(combination: string): string[] {
	return [...combination.matchAll(KEY_PATTERN)].map(([, key = ""]) => key.trim()).filter((key) => key !== "");
}

/** `#kbd(Ctrl+C)`: key caps, one per key. */
export function renderKeys(text: string): string {
	return replaceInlineTag(text, "kbd", (inner) => {
		const keys = splitKeys(inner);
		if (keys.length === 0) return null;
		const caps = keys.map((key) => `<kbd class="markdown-key">${escapeFully(key)}</kbd>`);
		return `<kbd class="markdown-keys">${caps.join('<span class="markdown-key-plus">+</span>')}</kbd>`;
	});
}

export function removeKeys(text: string): string {
	return replaceInlineTag(text, "kbd", (inner) => splitKeys(inner).join("+"));
}
