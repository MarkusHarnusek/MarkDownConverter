import type { Source } from "../types/index.ts";
import { escapeHtml } from "../core/escape.ts";

/** `#src[text](link)` at the start of a line. */
const SOURCE_PATTERN = /^#src\[([^\]]+)\]\(([^)]+)\)/;

/** The source a line declares, or null. */
export function matchSource(line: string): Source | null {
	const match = SOURCE_PATTERN.exec(line);
	if (!match) return null;
	const [, text = "", link = ""] = match;
	return { text, link };
}

/**
 * One collapsible block for a run of consecutive sources: a native `<details>`, so it opens
 * with the keyboard and needs no script. Each link opens in a new tab.
 */
export function renderSources(sources: readonly Source[]): string {
	const count = sources.length;
	const displayCount = count > 9 ? "9+" : count.toString();

	const items = sources.map(
		({ text, link }) =>
			`<li class="markdown-sources-item"><a href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer" class="markdown-link">${escapeHtml(text)}</a></li>`,
	);

	return (
		`<details class="markdown-sources">` +
		`<summary class="markdown-sources-summary"><span class="markdown-sources-label">Sources <span class="markdown-sources-count">${displayCount}</span></span></summary>` +
		`<ol class="markdown-sources-list">${items.join("")}</ol>` +
		`</details>`
	);
}
