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
 * One collapsible block for a run of consecutive sources. Its header calls the host's global
 * `toggleSources(id)`.
 */
export function renderSources(sources: readonly Source[]): string {
	const count = sources.length;
	const displayCount = count > 9 ? "9+" : count.toString();
	const id = createSourcesId();

	let html = `<div class="markdown-sources" id="${id}">`;
	html += `<div class="markdown-sources-header" onclick="toggleSources('${id}')">`;
	html += `<span class="markdown-sources-count">${displayCount}</span>`;
	html += `<span class="markdown-sources-label">Sources</span>`;
	html += `</div>`;
	html += `<div class="markdown-sources-list">`;

	sources.forEach((source, i) => {
		html += `<a href="${source.link}" target="_blank" class="markdown-sources-item">`;
		html += `<span class="markdown-sources-item-number">${i + 1}.</span>`;
		html += `<span class="markdown-sources-item-text">${escapeHtml(source.text)}</span>`;
		html += `</a>`;
	});

	html += `</div>`;
	html += `</div>`;
	return html;
}

function createSourcesId(): string {
	return `sources-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}
