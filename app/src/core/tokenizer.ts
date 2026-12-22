import type { CodeToken, TokenKind } from "../types/index.ts";
import type { Language } from "./languages.ts";
import { findLanguage } from "./languages.ts";

/**
 * Token alternatives after those of the language, tried in this order at each position:
 * numbers, a word followed by a dot, a word after a dot, punctuation, operator runs, other words,
 * whitespace.
 */
const NUMBER_SOURCE = String.raw`\b(?:0[xX][\da-fA-F]+|0[bB][01]+|\d+(?:\.\d+)?)\b`;
const OTHER_SOURCES = [
	String.raw`\b\w+(?=\.)`,
	String.raw`(?<=\.)\w+\b`,
	String.raw`[{}()[\];,.]`,
	String.raw`[-+\/*=%.&|!<>?:]+`,
	String.raw`\b\w+\b`,
	String.raw`\s+`,
];

const WORD = /^\w+$/;
const MARKUP = /^<.*>$/;
const ENTITY = /^&[a-zA-Z]+;/;

const PATTERNS = new WeakMap<Language, RegExp>();

/**
 * The pattern of a language, tried in this order at each position: line comments, block
 * comments closed on the same line, strings, what the language colors like a `#directive`, then
 * the alternatives all languages share. Each kind that the language decides is a named group.
 */
function patternOf(language: Language): RegExp {
	let pattern = PATTERNS.get(language);
	if (!pattern) {
		const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
		const comments = [
			...language.lineComments.map((start) => `${escape(start)}.*$`),
			...(language.blockComment ? [`${escape(language.blockComment[0])}.*?${escape(language.blockComment[1])}`] : []),
		];
		const groups = [
			`(?<comment>${comments.join("|")})`,
			`(?<string>${language.strings.join("|")})`,
			...(language.special ? [`(?<hash>${language.special})`] : []),
			`(?<number>${NUMBER_SOURCE})`,
		];
		pattern = new RegExp([...groups, ...OTHER_SOURCES].join("|"), "g");
		PATTERNS.set(language, pattern);
	}
	return pattern;
}

/**
 * Splits one line of code into classified tokens. Concatenating their values gives the line back.
 * `language` is a name as in `#codefs(…)`; one the highlighter does not know is read like C.
 */
export function tokenizeLine(line: string, language = "c"): CodeToken[] {
	const rules = findLanguage(language);
	const tokens: CodeToken[] = [];
	let lastIndex = 0;
	// Trimmed value of the previous matched token: whitespace resets it, unmatched text does not.
	let previousToken = "";

	for (const match of line.matchAll(patternOf(rules))) {
		const value = match[0];
		const index = match.index;

		if (index > lastIndex) {
			tokens.push({ kind: "text", value: line.slice(lastIndex, index) });
		}

		const nextChar = line.charAt(index + value.length);
		const group = (["comment", "string", "hash", "number"] as const).find((name) => match.groups?.[name] !== undefined);
		tokens.push({ kind: group ?? classifyToken(value, previousToken, nextChar, rules), value });

		previousToken = value.trim();
		lastIndex = index + value.length;
	}

	if (lastIndex < line.length) {
		tokens.push({ kind: "text", value: line.slice(lastIndex) });
	}

	return tokens;
}

/** For the tokens that no group of the language claims. The first rule that applies wins. */
function classifyToken(token: string, previousToken: string, nextChar: string, language: Language): TokenKind {
	if (WORD.test(token) && previousToken === ".") return "property";
	if (WORD.test(token) && nextChar === ".") return "object";
	if (language.keywords.has(language.ignoresCase ? token.toLowerCase() : token)) return "keyword";
	if (token === "[" || token === "]") return "square-bracket";
	if (token === "(" || token === ")") return "bracket";
	if (token === "{" || token === "}") return "curly-bracket";
	if (token === ".") return "dot";
	if (MARKUP.test(token)) return "markup";
	if (ENTITY.test(token)) return "entity";
	return "plain";
}
