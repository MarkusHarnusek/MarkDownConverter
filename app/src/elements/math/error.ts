import { escapeHtml, unescapeHtml } from "../../core/escape.ts";

/** The formula as written, and what is wrong with it. */
export function renderFormulaError(source: string, message: string, attributes = ""): string {
	const html = `<span class="markdown-math-error"${attributes && ` ${attributes}`}><code class="markdown-code">${escapeHtml(source)}</code> ${escapeHtml(message)}</span>`;
	// The markers of message blocks are split at colons.
	return html.replaceAll(":", "&#58;");
}

/* === Mistakes in a line of text === */

/**
 * The inline rules do not know their line. They mark a mistake with these attributes, and
 * reportInlineErrors finds it in the finished HTML.
 */
const INLINE_ERROR_PATTERN = /<span class="markdown-math-error" data-source="([^"]*)" data-message="([^"]*)"/g;

export function renderInlineError(source: string, message: string): string {
	return renderFormulaError(source, message, `data-source="${escapeHtml(source)}" data-message="${escapeHtml(message)}"`);
}

/** Calls `report` for each formula, once, although `#toc` and `#glossary` repeat what they list. */
export function reportInlineErrors(html: string, report: (source: string, message: string) => void): void {
	const errors = new Map([...html.matchAll(INLINE_ERROR_PATTERN)].map(([, source = "", message = ""]) => [source, message]));
	for (const [source, message] of errors) report(unescapeHtml(source), unescapeHtml(message));
}
