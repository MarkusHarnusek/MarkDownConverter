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
 * global `copyCodeBlock(button)`, which finds the code by `index` (`data-code-index`).
 */
export function renderFormattedCodeBlock(language: string, lines: readonly string[], index: number): string {
	const lineNumbers = lines.map((_, i) => `<span class="markdown-formatted-code-line-number">${i + 1}</span>`).join("<br>");

	// The code lines container is `white-space: pre-wrap`: keep whitespace out of it.
	return `<div class="markdown-formatted-code" data-code-index="${index}">
	<div class="markdown-formatted-code-header">
		<p class="code-lang">${language}</p>
		<button class="code-copy-button" onclick="copyCodeBlock(this)">
			<img class="icon" src="${ICONS.copy}" alt="copy-icon">
			<span class="code-copy-text">Copy</span>
		</button>
	</div>
	<div class="markdown-formatted-code-content">
		<div class="markdown-formatted-code-line-numbers">${lineNumbers}</div>
		<div class="markdown-formatted-code-content-lines">${highlightCode(lines).join("")}</div>
	</div>
</div>`;
}
