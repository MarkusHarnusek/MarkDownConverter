import { escapeFully, escapeHtml, unescapeHtml } from "../../core/escape.ts";
import { splitArguments } from "../../core/math/expression.ts";
import { replaceInlineTag } from "./inline-tag.ts";

/*
 * `#abbr(CPU, Central Processing Unit)`. In a sentence, it is the abbreviation with its meaning;
 * a line of only such tags defines them and shows nothing. Either way, addAbbreviations then
 * gives the meaning to every other "CPU" on the page.
 */

/** A whole line of `#abbr(…)` tags. */
const DEFINITION_LINE_PATTERN = /^\s*(?:#abbr\((?:[^()]|\([^()]*\))*\)\s*)+$/;
const ABBREVIATION_PATTERN = /<abbr class="markdown-abbr" title="([^"]*)">([^<]*)<\/abbr>/g;

/** An HTML tag. Its attributes are quoted, and may hold `<` and `>`. */
const TAG_PATTERN = /(<\/?[a-zA-Z][^<>"]*(?:"[^"]*"[^<>"]*)*>)/;

/** Where the text is not prose, or already has a meaning: no abbreviation is marked in them. */
const SKIPPED_ELEMENTS: ReadonlySet<string> = new Set(["a", "abbr", "button", "code", "kbd", "math", "pre", "script", "style", "svg", "textarea"]);

function splitDefinition(inner: string): { term: string; meaning: string } {
	const [term = "", ...meaning] = splitArguments(inner);
	return { term, meaning: meaning.join(", ") };
}

export function renderAbbreviations(text: string): string {
	return replaceInlineTag(text, "abbr", (inner) => {
		const { term, meaning } = splitDefinition(inner);
		if (term === "") return null;
		// Without a meaning, it is the term; addAbbreviations finds its meaning elsewhere.
		if (meaning === "") return escapeFully(term);
		return `<abbr class="markdown-abbr" title="${escapeFully(meaning)}">${escapeFully(term)}</abbr>`;
	});
}

export function removeAbbreviations(text: string): string {
	return replaceInlineTag(text, "abbr", (inner) => splitDefinition(inner).term);
}

/** The definitions on a line of only `#abbr(…)` tags, or null for any other line. */
export function matchAbbreviationLine(line: string, report: (message: string) => void): { term: string; meaning: string }[] | null {
	if (!DEFINITION_LINE_PATTERN.test(line)) return null;
	const definitions: { term: string; meaning: string }[] = [];
	replaceInlineTag(line, "abbr", (inner, source) => {
		const definition = splitDefinition(inner);
		if (definition.term === "" || definition.meaning === "") {
			report(`${source} needs a term and its meaning, such as #abbr(CPU, Central Processing Unit).`);
		} else {
			definitions.push(definition);
		}
		return "";
	});
	return definitions;
}

/**
 * Marks every abbreviation that has a meaning on the page, once the whole page is converted.
 * `definitions` are those of the definition lines; those in sentences are found in the HTML. The
 * first meaning of a term counts. Terms match as whole words, in the text between tags only.
 */
export function addAbbreviations(html: string, definitions: ReadonlyMap<string, string>): string {
	const meanings = new Map(definitions);
	for (const [, title = "", term = ""] of html.matchAll(ABBREVIATION_PATTERN)) {
		const key = unescapeHtml(term);
		if (!meanings.has(key)) meanings.set(key, unescapeHtml(title));
	}
	if (meanings.size === 0) return html;

	const forms = new Map<string, string>();
	for (const term of meanings.keys()) {
		forms.set(term, term);
		forms.set(escapeHtml(term), term);
	}
	const alternatives = [...forms.keys()].sort((a, b) => b.length - a.length).map((form) => form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
	const termPattern = new RegExp(`(?<![\\w&#])(?:${alternatives.join("|")})(?!\\w)`, "g");

	let skipped = 0;
	return html
		.split(TAG_PATTERN)
		.map((part) => {
			const tag = /^<(\/?)([a-zA-Z][\w-]*)[^]*?(\/?)>$/.exec(part);
			if (tag) {
				const [, closing, name = "", selfClosing] = tag;
				if (SKIPPED_ELEMENTS.has(name.toLowerCase()) && !selfClosing) skipped = Math.max(0, skipped + (closing ? -1 : 1));
				return part;
			}
			if (skipped > 0 || part === "") return part;
			return part.replace(termPattern, (match) => {
				const term = forms.get(match) ?? match;
				return `<abbr class="markdown-abbr" title="${escapeFully(meanings.get(term) ?? "")}">${match}</abbr>`;
			});
		})
		.join("");
}
