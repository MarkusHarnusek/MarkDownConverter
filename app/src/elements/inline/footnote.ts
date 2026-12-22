import { findClosing } from "../../core/brackets.ts";

/*
 * `^[text]`: a footnote. Its number shows the text when pointed at or focused, and links to the
 * list of footnotes at the end of the page. The text is any inline markdown, links included.
 *
 * The inline rules do not know how many footnotes came before: renderFootnotes marks the text
 * with private use characters, and numberFootnotes numbers them once the page is converted.
 */
const FOOTNOTE_START_PATTERN = /`[^`]*`|<[^<>]*>|\^\[/g;
const FOOTNOTE_PATTERN = /([^]*)/g;

/** Calls `replace` with the text of each footnote, and puts in what it returns. */
function replaceFootnotes(text: string, replace: (content: string) => string): string {
	const pattern = new RegExp(FOOTNOTE_START_PATTERN);
	let result = "";
	let done = 0;
	for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
		if (match[0] !== "^[") continue;
		const open = match.index + 1;
		const close = findClosing(text.slice(open), "[", "]");
		const content = close === -1 ? "" : text.slice(open + 1, open + close).trim();
		if (content === "") continue;
		result += text.slice(done, match.index) + replace(content);
		done = open + close + 1;
		pattern.lastIndex = done;
	}
	return result + text.slice(done);
}

/** Runs before the link rules, since the text may hold links. Colons would split the markers of message blocks. */
export function renderFootnotes(text: string): string {
	return replaceFootnotes(text, (content) => `<span class="markdown-footnote">${content.replaceAll(":", "&#58;")}</span>`);
}

/** Footnotes are not part of the text they explain, so plain text, such as a heading's, leaves them out. */
export function removeFootnotes(text: string): string {
	return replaceFootnotes(text, () => "");
}

/** Numbers the footnotes of the page in order, and adds their list at its end. */
export function numberFootnotes(html: string): string {
	const notes: string[] = [];
	const body = html.replace(FOOTNOTE_PATTERN, (_match, content: string) => {
		notes.push(content);
		const n = notes.length;
		return (
			`<sup class="markdown-footnote-ref"><a href="#md-footnote-${n}" id="md-footnote-ref-${n}" class="markdown-link" aria-describedby="md-footnote-tip-${n}">${n}</a></sup>` +
			`<span class="markdown-footnote-tip" id="md-footnote-tip-${n}" role="tooltip">${content}</span>`
		);
	});
	if (notes.length === 0) return html;

	const items = notes.map(
		(content, i) =>
			`<li id="md-footnote-${i + 1}" class="markdown-footnotes-item">${content} ` +
			`<a href="#md-footnote-ref-${i + 1}" class="markdown-link markdown-footnotes-back" aria-label="Back to footnote ${i + 1} in the text">↩&#xFE0E;</a></li>`,
	);
	return `${body}\n<section class="markdown-footnotes" aria-label="Footnotes"><ol class="markdown-footnotes-list">${items.join("")}</ol></section>`;
}
