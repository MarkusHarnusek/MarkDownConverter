import { escapeHtml } from "../core/escape.ts";

/** A line that starts with three backticks opens or closes a plain code block. */
const FENCE_PATTERN = /^```/;

export const CODE_BLOCK_OPEN = '<pre class="markdown-code-block">';
export const CODE_BLOCK_CLOSE = "</pre>";

export function isCodeFence(line: string): boolean {
	return FENCE_PATTERN.test(line);
}

/** A line inside the block: escaped, not highlighted. */
export function renderCodeLine(line: string): string {
	return escapeHtml(line);
}
