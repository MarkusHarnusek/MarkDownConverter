import { parseInline } from "../core/inline-parser.ts";

/** `*`, `-` or `+`, then whitespace. */
const UNORDERED_ITEM_PATTERN = /^(\*|\-|\+)\s/;

/** Digits, a dot, then whitespace. */
const ORDERED_ITEM_PATTERN = /^\d+\.\s/;

export const UNORDERED_LIST_OPEN = '<ul class="markdown-list">';
export const UNORDERED_LIST_CLOSE = "</ul>";
export const ORDERED_LIST_OPEN = '<ol class="markdown-ordered-list-spaced">';
export const ORDERED_LIST_CLOSE = "</ol>";

export function isUnorderedListItem(line: string): boolean {
	return UNORDERED_ITEM_PATTERN.test(line);
}

export function isOrderedListItem(line: string): boolean {
	return ORDERED_ITEM_PATTERN.test(line);
}

export function renderUnorderedListItem(line: string): string {
	return `<li class="markdown-list-item">${parseInline(line.replace(UNORDERED_ITEM_PATTERN, ""))}</li>`;
}

export function renderOrderedListItem(line: string): string {
	return `<li class="markdown-ordered-list-item">${parseInline(line.replace(ORDERED_ITEM_PATTERN, ""))}</li>`;
}
