import { findClosing } from "../../core/brackets.ts";
import { escapeHtml } from "../../core/escape.ts";
import { highlightTokens } from "../../core/highlighter.ts";
import { ICONS } from "../../core/icons.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { splitArguments } from "../../core/math/expression.ts";

/** `#codefs(`, anywhere in a line, not only at the start. */
const START_TAG = "#codefs";

/** `#codefe`, anywhere in a line. */
const END_PATTERN = /#codefe/;

/** `#note(3) text`: an explanation of line 3 of the code above it. */
const NOTE_PATTERN = /^#note(?:\((.*?)\))?(?=\s|$)\s*(.*)$/;

/** What the brackets of `#codefs(js, hl=2-4, file=main.ts, start=10)` say. */
export interface CodeOptions {
	language: string;
	file: string | null;
	/** Number of the first line. */
	start: number;
	/** The numbers of the highlighted lines, as shown. */
	marked: ReadonlySet<number>;
}

/** An explanation of a line, by its number as shown. */
export interface CodeNote {
	line: number;
	/** Markdown. */
	text: string;
}

export interface FormattedCode {
	options: CodeOptions;
	lines: readonly string[];
	/** Index in `codeBlocks`, for the copy button. */
	index: number;
	notes: readonly CodeNote[];
}

/**
 * What is in the brackets of a line that opens a block, or null. Brackets may be nested, as in
 * `file=main(2).c`.
 */
export function matchFormattedCodeStart(line: string): string | null {
	const start = line.indexOf(`${START_TAG}(`);
	if (start === -1) return null;
	const rest = line.slice(start + START_TAG.length);
	const end = findClosing(rest, "(", ")");
	const options = end === -1 ? "" : rest.slice(1, end);
	return options.trim() === "" ? null : options;
}

export function isFormattedCodeEnd(line: string): boolean {
	return END_PATTERN.test(line);
}

/**
 * Reads the options of `#codefs(…)`. The first one without `=` is the language; without one, the
 * extension of the file is. `hl` takes line numbers and ranges, separated by commas or spaces.
 */
export function parseCodeOptions(text: string, report: (message: string) => void = () => {}): CodeOptions {
	let language = "";
	let file: string | null = null;
	let start = 1;
	const marks: string[] = [];
	let lastKey = "";

	for (const part of splitArguments(text)) {
		const equals = part.indexOf("=");
		if (equals === -1) {
			if (lastKey === "hl" && /^[\d\s-]+$/.test(part)) marks.push(part);
			else if (language === "" && lastKey === "") language = part;
			else report(`"${part}" is not an option of #codefs. Write it as name=value, such as hl=${part}.`);
			continue;
		}

		const key = part.slice(0, equals).trim().toLowerCase();
		const value = part.slice(equals + 1).trim();
		lastKey = key === "highlight" ? "hl" : key;
		if (lastKey === "hl") marks.push(value);
		else if (key === "file") file = value || null;
		else if (key === "lang" || key === "language") language = value;
		else if (key === "start" && /^\d+$/.test(value)) start = Number(value);
		else if (key === "start") report(`start=${value} is not a line number. Write a whole number, such as start=10.`);
		else report(`#codefs has no option "${key}". It takes a language, hl, file and start.`);
	}

	if (language === "" && file) language = /\.(\w+)$/.exec(file)?.[1] ?? "";
	return { language, file, start, marked: parseLineNumbers(marks.join(" "), report) };
}

/** `2-4 7` or `2-4, 7`: the numbers 2, 3, 4 and 7. */
function parseLineNumbers(text: string, report: (message: string) => void): Set<number> {
	const numbers = new Set<number>();
	for (const range of text.split(/[\s,;]+/).filter((range) => range !== "")) {
		const [, from = "", to = from] = /^(\d+)(?:-(\d+))?$/.exec(range) ?? [];
		if (from === "" || Number(to) < Number(from)) {
			report(`"${range}" is not a line or a range of lines, such as hl=2-4.`);
			continue;
		}
		for (let line = Number(from); line <= Number(to); line++) numbers.add(line);
	}
	return numbers;
}

/** The note a line declares, or null. `line` is null when its number is missing or not one. */
export function matchCodeNote(line: string): { line: number | null; text: string } | null {
	const match = NOTE_PATTERN.exec(line);
	if (!match) return null;
	const [, target = "", text = ""] = match;
	return { line: /^\s*\d+\s*$/.test(target) ? Number(target) : null, text: text.trim() };
}

/**
 * A highlighted block with line numbers and a copy button. The button calls the host's
 * global `copyCodeBlock(button)`, which finds the code by `index` (`data-code-index`) and
 * may report the result in the button's `.markdown-formatted-code-copy-label`, a live region.
 *
 * Highlighted lines are marked on the number and the code. A note puts its number at the end of
 * its line, and is listed below the code with the line it explains.
 */
export function renderFormattedCodeBlock({ options, lines, index, notes }: FormattedCode): string {
	const { language, file, start, marked } = options;
	const number = (i: number) => start + i;
	const markClass = (i: number, base: string) => (marked.has(number(i)) ? `${base} ${base}-marked` : base);
	const markers = (i: number) =>
		notes
			.map((note, n) => (note.line === number(i) ? `<span class="markdown-code-note-marker" aria-hidden="true">${n + 1}</span>` : ""))
			.join("");

	const lineNumbers = lines.map((_, i) => `<span class="${markClass(i, "markdown-formatted-code-line-number")}">${number(i)}</span>`).join("");
	const codeLines = lines.map((line, i) => {
		const marker = markers(i);
		const code = line === "" && marker === "" ? "<br>" : highlightTokens(line, language);
		return `<p class="${markClass(i, "markdown-code-line")}">${code}${marker}</p>`;
	});
	const fileName = file ? `<span class="markdown-formatted-code-file">${escapeHtml(file)}</span>` : "";
	const languageName = file && language ? `<span class="markdown-formatted-code-language-name">${escapeHtml(language)}</span>` : escapeHtml(language);

	return `<div class="markdown-formatted-code" data-code-index="${index}">
	<div class="markdown-formatted-code-header">
		<span class="markdown-formatted-code-language">${fileName}${languageName}</span>
		<button type="button" class="markdown-formatted-code-copy" onclick="copyCodeBlock(this)">${ICONS.copy}<span class="markdown-formatted-code-copy-label" aria-live="polite">Copy</span></button>
	</div>
	<div class="markdown-formatted-code-content">
		<div class="markdown-formatted-code-line-numbers" aria-hidden="true">${lineNumbers}</div>
		<div class="markdown-formatted-code-content-lines">${codeLines.join("")}</div>
	</div>${renderNotes(notes)}
</div>`;
}

function renderNotes(notes: readonly CodeNote[]): string {
	if (notes.length === 0) return "";
	const items = notes.map(
		({ line, text }, n) =>
			`<li class="markdown-code-note"><span class="markdown-code-note-marker" aria-hidden="true">${n + 1}</span>` +
			`<span><span class="markdown-code-note-line">Line ${line}</span> ${parseEscapedInline(text)}</span></li>`,
	);
	return `\n\t<ol class="markdown-code-notes" aria-label="Notes on the code">${items.join("")}</ol>`;
}
