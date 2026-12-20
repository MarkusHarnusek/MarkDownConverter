import { escapeHtml } from "../core/escape.ts";
import { highlightCode } from "../core/highlighter.ts";
import { ICONS } from "../core/icons.ts";

/** `#codefs(language)`. It is found anywhere in a line, not only at the start. */
const START_PATTERN = /#codefs\(([^)]+)\)/;

/** `#codefe`, anywhere in a line. */
const END_PATTERN = /#codefe/;

/** The language of a line that opens a block, or null. */
export function matchFormattedCodeStart(line: string): string | null {
	return START_PATTERN.exec(line)?.[1] ?? null;
}

export function isFormattedCodeEnd(line: string): boolean {
	return END_PATTERN.test(line);
}

/**
 * A highlighted block with line numbers and a copy button. The button calls the host's
 * global `copyCodeBlock(button)`, which finds the code by `index` (`data-code-index`) and
 * may report the result in the button's `.markdown-formatted-code-copy-label`, a live region.
 */
export function renderFormattedCodeBlock(language: string, lines: readonly string[], index: number): string {
	const lineNumbers = lines.map((_, i) => `<span class="markdown-formatted-code-line-number">${i + 1}</span>`).join("");

	return `<div class="markdown-formatted-code" data-code-index="${index}">
	<div class="markdown-formatted-code-header">
		<span class="markdown-formatted-code-language">${escapeHtml(language)}</span>
		<button type="button" class="markdown-formatted-code-copy" onclick="copyCodeBlock(this)">${ICONS.copy}<span class="markdown-formatted-code-copy-label" aria-live="polite">Copy</span></button>
	</div>
	<div class="markdown-formatted-code-content">
		<div class="markdown-formatted-code-line-numbers" aria-hidden="true">${lineNumbers}</div>
		<div class="markdown-formatted-code-content-lines">${highlightCode(lines).join("")}</div>
	</div>
</div>`;
}
