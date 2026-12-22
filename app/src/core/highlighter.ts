import type { CodeToken, TokenKind } from "../types/index.ts";
import { escapeHtml } from "./escape.ts";
import { tokenizeLine } from "./tokenizer.ts";

type ColoredTokenKind = Exclude<TokenKind, "markup" | "entity" | "plain" | "text">;

/** CSS class of each colored token kind, defined in markdown-styles.css. */
const TOKEN_CLASSES: Readonly<Record<ColoredTokenKind, string>> = {
	comment: "markdown-code-comment",
	hash: "markdown-code-hash",
	string: "markdown-code-qmark",
	number: "markdown-code-number",
	property: "markdown-code-property",
	object: "markdown-code-object",
	keyword: "markdown-code-keyword",
	"square-bracket": "markdown-code-square-brackets",
	bracket: "markdown-code-brackets",
	"curly-bracket": "markdown-code-curly-brackets",
	dot: "markdown-code-dot",
};

/**
 * Highlights code, returning one `<p>` per line. The input is raw: escaping happens here.
 * `language` is a name as in `#codefs(…)`; one the highlighter does not know is read like C.
 */
export function highlightCode(lines: readonly string[], language = "c"): string[] {
	return lines.map((line) => highlightLine(line, language));
}

/**
 * Highlights one line of code as a `<p class="markdown-code-line">`, which the stylesheet makes
 * keep its whitespace. An empty line becomes `<br>`.
 */
export function highlightLine(line: string, language = "c"): string {
	return `<p class="markdown-code-line">${line === "" ? "<br>" : highlightTokens(line, language)}</p>`;
}

/** The highlighted tokens of one line, without the element around them. */
export function highlightTokens(line: string, language = "c"): string {
	return tokenizeLine(line, language).map(renderToken).join("");
}

function renderToken({ kind, value }: CodeToken): string {
	switch (kind) {
		case "text":
			return escapeHtml(value);
		case "markup":
			return value;
		case "entity":
			return `<span>${value}</span>`;
		case "plain":
			return `<span>${escapeHtml(value)}</span>`;
		default:
			return `<span class="${TOKEN_CLASSES[kind]}">${escapeHtml(value)}</span>`;
	}
}
