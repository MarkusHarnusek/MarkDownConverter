import type { CodeToken, TokenKind } from "../types/index.ts";
import { C_FAMILY_KEYWORDS } from "./keywords.ts";

/**
 * Token alternatives, tried in this order at each position: line comments, block comments
 * closed on the same line, double- and single-quoted strings, `#directives`, numbers, a word
 * followed by a dot, a word after a dot, punctuation, operator runs, other words, whitespace.
 */
const TOKEN_PATTERN = /\/\/.*?$|\/\*.*?\*\/|"[^"]*"|'[^']*'|#\w+|\b\d+(?:\.\d+)?\b|\b\w+(?=\.)|(?<=\.)\w+\b|[{}()[\];,.]|[-+\/*=%.&|!<>?:]+|\b\w+\b|\s+/g;

const WORD = /^\w+$/;
const NUMBER = /^\d+(?:\.\d+)?$/;
const MARKUP = /^<.*>$/;
const ENTITY = /^&[a-zA-Z]+;/;

/** Splits one line of code into classified tokens. Concatenating their values gives the line back. */
export function tokenizeLine(line: string): CodeToken[] {
	const tokens: CodeToken[] = [];
	let lastIndex = 0;
	// Trimmed value of the previous matched token: whitespace resets it, unmatched text does not.
	let previousToken = "";

	for (const match of line.matchAll(TOKEN_PATTERN)) {
		const value = match[0];
		const index = match.index;

		if (index > lastIndex) {
			tokens.push({ kind: "text", value: line.slice(lastIndex, index) });
		}

		const nextChar = line.charAt(index + value.length);
		tokens.push({ kind: classifyToken(value, previousToken, nextChar), value });

		previousToken = value.trim();
		lastIndex = index + value.length;
	}

	if (lastIndex < line.length) {
		tokens.push({ kind: "text", value: line.slice(lastIndex) });
	}

	return tokens;
}

/** The first rule that applies wins. */
function classifyToken(token: string, previousToken: string, nextChar: string): TokenKind {
	if (token.startsWith("//") || token.startsWith("/*")) return "comment";
	if (token.startsWith("#")) return "hash";
	if (token.startsWith('"') || token.startsWith("'")) return "string";
	if (NUMBER.test(token)) return "number";
	if (WORD.test(token) && previousToken === ".") return "property";
	if (WORD.test(token) && nextChar === ".") return "object";
	if (C_FAMILY_KEYWORDS.has(token)) return "keyword";
	if (token === "[" || token === "]") return "square-bracket";
	if (token === "(" || token === ")") return "bracket";
	if (token === "{" || token === "}") return "curly-bracket";
	if (token === ".") return "dot";
	if (MARKUP.test(token)) return "markup";
	if (ENTITY.test(token)) return "entity";
	return "plain";
}
