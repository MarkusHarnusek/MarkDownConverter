import type { AtomType, MathFont } from "./latex-symbols.ts";
import { escapeHtml } from "../escape.ts";
import { chemistryToLatex } from "./chemistry.ts";
import {
	ACCENTS,
	BRACKETS,
	CHARACTERS,
	DELIMITERS,
	FONT_COMMANDS,
	FUNCTIONS,
	LIMIT_FUNCTIONS,
	SPACES,
	STRETCHY_ARROWS,
	SYMBOLS,
	toAlphabet,
} from "./latex-symbols.ts";
import { SourceError } from "../source-error.ts";

/*
 * LaTeX formulas to MathML, which browsers draw themselves: no fonts or scripts to load. It knows
 * the part of LaTeX that notes use, and says what it does not know. The browser spaces operators
 * and stretches brackets; what it cannot know from the MathML, such as that the minus in `= -3` is
 * a sign, is written into the operator's attributes.
 */

/** `inline` in a line of text, `display` with full-size fractions and sums, `block` also on its own line. */
export type FormulaMode = "inline" | "display" | "block";

const MODE_ATTRIBUTES: Readonly<Record<FormulaMode, string>> = {
	inline: "",
	display: ' displaystyle="true"',
	block: ' display="block"',
};

/** Converts a formula. Throws a SourceError that says what is wrong with it. */
export function latexToMathml(latex: string, mode: FormulaMode = "inline"): string {
	const content = new LatexParser(latex).parse();
	// The markers of message blocks are split at colons.
	return `<math class="markdown-math"${MODE_ATTRIBUTES[mode]}>${content}</math>`.replaceAll(":", "&#58;");
}

/** One piece of a formula, as MathML. */
interface Atom {
	html: string;
	type: AtomType;
	/** Its scripts go above and below: in display mode only, or always. */
	limits?: "display" | "always";
}

const MAX_DEPTH = 60;
const COMMAND_PATTERN = /\\([a-zA-Z]+|[^])/uy;
const NUMBER_PATTERN = /\d+(?:\.\d+)*|\.\d+/y;
const WORD_PATTERN = /\p{L}+/uy;
const ROW_END_PATTERN = /\\(?:\\|(?:right|middle|end)(?![a-zA-Z]))/y;
const ESCAPED_CHARACTERS: ReadonlySet<string> = new Set(["%", "$", "&", "#", "_"]);
/** Between these, a plus or minus is a sign, and not an operator between two values. */
const BEFORE_SIGN: ReadonlySet<AtomType | null> = new Set<AtomType | null>([null, "bin", "rel", "open", "punct", "op", "big"]);
const AFTER_SIGN: ReadonlySet<AtomType | null> = new Set<AtomType | null>([null, "rel", "close", "punct"]);
/** For operators that keep their size, and have no space around them. */
const PLAIN = 'stretchy="false" lspace="0" rspace="0"';

const MATRIX_FENCES: ReadonlyMap<string, readonly [open: string, close: string]> = new Map([
	["matrix", ["", ""]],
	["smallmatrix", ["", ""]],
	["pmatrix", ["(", ")"]],
	["bmatrix", ["[", "]"]],
	["Bmatrix", ["{", "}"]],
	["vmatrix", ["|", "|"]],
	["Vmatrix", ["‖", "‖"]],
]);

class LatexParser {
	private readonly source: string;
	private position = 0;
	private depth = 0;
	private font: MathFont = "italic";
	/** In an index or exponent, operators have no space around them. */
	private isTight = false;

	constructor(source: string) {
		this.source = source;
	}

	/** Several lines, separated by `\\`, are aligned at `&`, like in an `aligned` environment. */
	parse(): string {
		const rows = this.parseCells(true);
		if (this.position < this.source.length) throw this.unexpected();
		if (!rows.flat().some((cell) => cell !== "")) throw new SourceError("The formula is empty.");
		return rows.flat().length === 1 ? `<mrow>${rows[0]?.[0]}</mrow>` : renderTable(rows, "aligned");
	}

	/* === Rows of atoms === */

	/** The atoms up to what ends them: a closing brace, `&`, `\\`, `\right`, `\middle`, `\end`, or `close`. */
	private parseRow(close?: string, before: AtomType | null = null): string {
		return this.nest(() => {
			const atoms: Atom[] = [];
			while (!this.isAtRowEnd(close)) atoms.push(this.parseScripted(close));
			return this.joinAtoms(atoms, before);
		});
	}

	private isAtRowEnd(close?: string): boolean {
		this.skipSpace();
		const next = this.source[this.position];
		if (next === undefined || next === "}" || next === "&" || next === close) return true;
		ROW_END_PATTERN.lastIndex = this.position;
		return ROW_END_PATTERN.test(this.source);
	}

	/** Puts atoms next to each other, with the spaces that depend on their neighbors. */
	private joinAtoms(atoms: readonly Atom[], before: AtomType | null): string {
		let previous = before;
		let html = "";
		atoms.forEach((atom, i) => {
			if (atom.type === "space") {
				html += atom.html;
				return;
			}
			const next = atoms[i + 1]?.type ?? null;
			const isSign = atom.type === "bin" && (BEFORE_SIGN.has(previous) || AFTER_SIGN.has(next));
			const type = isSign ? "ord" : atom.type;
			const hasSpaceBefore = type === "op" && (previous === "ord" || previous === "close" || previous === "fenced");
			const hasSpaceAfter = previous === "op" && (type === "ord" || type === "op" || type === "big");
			if ((hasSpaceBefore || hasSpaceAfter) && !this.isTight) html += renderSpace(0.1667);
			const isTight = isSign || (this.isTight && (type === "bin" || type === "rel" || type === "punct"));
			html += isTight ? removeSpacing(atom.html) : atom.html;
			previous = type;
		});
		return html;
	}

	/** Runs `parse` one level deeper. Without a limit, thousands of braces would overflow the stack. */
	private nest<T>(parse: () => T): T {
		if (this.depth >= MAX_DEPTH) throw new SourceError("The formula is nested too deeply.");
		this.depth++;
		const result = parse();
		this.depth--;
		return result;
	}

	/* === One atom, with its index and exponent === */

	private parseScripted(close?: string): Atom {
		const first = this.source[this.position] ?? "";
		// A script may have no base, such as the mass number in `^{14}C`.
		const base: Atom = "^_'".includes(first) ? ordinary("<mrow></mrow>") : this.parseAtom();
		let { limits } = base;
		let sub: string | null = null;
		let sup: string | null = null;
		let primes = "";

		for (;;) {
			this.skipSpace();
			const next = this.source[this.position];
			if (next === undefined || next === close) break;
			if (next === "'") {
				primes += "′";
				this.position++;
			} else if (next === "^") {
				if (sup !== null) throw new SourceError("Two exponents in a row. Use braces, such as {a^b}^c.");
				sup = this.parseScript();
			} else if (next === "_") {
				if (sub !== null) throw new SourceError("Two indices in a row. Use braces, such as {a_b}_c.");
				sub = this.parseScript();
			} else if (this.takeCommand("limits")) {
				limits = "always";
			} else if (this.takeCommand("nolimits")) {
				limits = undefined;
			} else {
				break;
			}
		}

		// Math fonts draw a prime raised already, so it is not an exponent.
		const addPrimes = (html: string) => (primes ? `<mrow>${html}${operator(primes, PLAIN)}</mrow>` : html);
		if (sup === null && sub === null) return { ...base, html: addPrimes(base.html) };
		// An index goes under the prime, right behind its letter.
		if (primes && sup === null) return { html: addPrimes(`<msub>${base.html}${sub}</msub>`), type: base.type };
		let html = addPrimes(base.html);
		if (limits === "always") html = html.replace(/^<mo\b(?![^>]*movablelimits)/, '<mo movablelimits="false"');
		const [both, below, above] = limits ? ["munderover", "munder", "mover"] : ["msubsup", "msub", "msup"];
		const element = sub !== null && sup !== null ? both : sub !== null ? below : above;
		return { html: `<${element}>${html}${sub ?? ""}${sup ?? ""}</${element}>`, type: base.type };
	}

	private parseScript(): string {
		this.position++;
		const wasTight = this.isTight;
		this.isTight = true;
		const html = this.parseArgument();
		this.isTight = wasTight;
		return html;
	}

	private parseAtom(): Atom {
		if (this.source[this.position] === "\\") return this.parseCommand(this.readCommand());
		const number = this.read(NUMBER_PATTERN);
		if (number) return this.renderNumber(number);
		// Upright letters next to each other are one word, such as a unit.
		const word = this.font === "normal" ? this.read(WORD_PATTERN) : "";
		if (word) return this.renderLetters(word);

		const character = this.readCharacter();
		if (character === "{") return this.parseGroup();
		if (character === "~") return { html: renderSpace(0.25), type: "space" };
		if (character === "|" || character === "/" || character === ".") return ordinary(operator(character, PLAIN));
		const [symbol, type] = CHARACTERS.get(character) ?? [];
		if (symbol !== undefined && type !== undefined && type !== "ord") return renderSymbol(symbol, type);
		if (/\p{L}/u.test(character)) return this.renderLetters(character);
		return ordinary(symbol === undefined ? `<mtext>${escapeHtml(character)}</mtext>` : `<mi>${symbol}</mi>`);
	}

	/** What follows a `{`, up to its `}`. */
	private parseGroup(): Atom {
		const html = this.parseRow();
		if (this.source[this.position] !== "}") {
			throw this.position < this.source.length ? this.unexpected() : new SourceError("A closing } is missing.");
		}
		this.position++;
		// A single operator in braces, such as `{,}`, has no space around it.
		return ordinary(`<mrow>${/^<mo\b[^<]*<\/mo>$/.test(html) ? removeSpacing(html) : html}</mrow>`);
	}

	/** `{…}`, or the next letter, digit or command. */
	private parseArgument(): string {
		this.skipSpace();
		const next = this.source[this.position];
		if (next === undefined || "}&^_".includes(next)) throw new SourceError("Something is missing after a command, a ^ or a _.");
		if (/\d/.test(next)) {
			this.position++;
			return this.renderNumber(next).html;
		}
		if (/\p{L}/u.test(next)) {
			this.position++;
			return this.renderLetters(next).html;
		}
		return this.nest(() => this.joinAtoms([this.parseAtom()], null));
	}

	/** `[…]`, or null. */
	private parseOptional(): string | null {
		this.skipSpace();
		if (this.source[this.position] !== "[") return null;
		this.position++;
		const html = this.parseRow("]");
		if (this.source[this.position] !== "]") throw new SourceError("A closing ] is missing.");
		this.position++;
		return `<mrow>${html}</mrow>`;
	}

	/** The text in braces, as written. */
	private readText(): string {
		this.skipSpace();
		if (this.source[this.position] !== "{") throw new SourceError("A { is missing.");
		const start = ++this.position;
		for (let depth = 1; this.position < this.source.length; this.position++) {
			const character = this.source[this.position];
			if (character === "\\") this.position++;
			else if (character === "{") depth++;
			else if (character === "}" && --depth === 0) return this.source.slice(start, this.position++);
		}
		throw new SourceError("A closing } is missing.");
	}

	/* === Commands === */

	private parseCommand(name: string): Atom {
		const symbol = SYMBOLS.get(name);
		if (symbol) {
			const [character, type] = symbol;
			if (type !== "ord") return renderSymbol(character, type);
			// Capital Greek letters are upright, like in LaTeX.
			if (this.font === "italic" && /[Α-Ω]/.test(character)) return ordinary(renderName(character));
			return this.renderLetters(character);
		}
		if (FUNCTIONS.has(name)) return { html: renderName(name), type: "op" };
		if (LIMIT_FUNCTIONS.has(name)) return renderLimitFunction(name.replace(/^lim(?=sup|inf)/, "lim "));
		if (ESCAPED_CHARACTERS.has(name)) return ordinary(`<mtext>${escapeHtml(name)}</mtext>`);

		const space = SPACES.get(name);
		if (space !== undefined) return { html: renderSpace(space), type: "space" };

		const bracket = BRACKETS.get(name);
		if (bracket) return { html: operator(DELIMITERS.get(`\\${name}`) ?? "", PLAIN), type: bracket };

		const font = FONT_COMMANDS.get(name);
		if (font) return this.parseInFont(font);

		if (ACCENTS.has(name)) return this.parseAccent(name);

		const arrow = STRETCHY_ARROWS.get(name);
		if (arrow) return this.parseLabelledArrow(arrow);

		const size = /^([bB])ig(g?)([lrm]?)$/.exec(name);
		if (size) {
			const height = (size[1] === "b" ? 1.2 : 1.8) + (size[2] ? 1.2 : 0);
			const attributes = `stretchy="true" symmetric="true" minsize="${height}em" maxsize="${height}em" lspace="0" rspace="0"`;
			return { html: operator(this.readDelimiter(), attributes), type: size[3] === "l" ? "open" : size[3] === "r" ? "close" : "ord" };
		}

		switch (name) {
			case "frac":
				return ordinary(`<mfrac>${this.parseArgument()}${this.parseArgument()}</mfrac>`);
			case "dfrac":
			case "cfrac":
				return ordinary(`<mfrac displaystyle="true">${this.parseArgument()}${this.parseArgument()}</mfrac>`);
			case "tfrac":
				return ordinary(`<mfrac displaystyle="false">${this.parseArgument()}${this.parseArgument()}</mfrac>`);
			case "binom":
				return renderFenced("(", `<mfrac linethickness="0">${this.parseArgument()}${this.parseArgument()}</mfrac>`, ")");
			case "sqrt": {
				const index = this.parseOptional();
				const content = this.parseArgument();
				return ordinary(index ? `<mroot>${content}${index}</mroot>` : `<msqrt>${content}</msqrt>`);
			}
			case "left":
				return this.parseFenced();
			case "begin":
				return this.parseEnvironment();
			case "text":
			case "textrm":
			case "textnormal":
			case "mbox":
				return ordinary(renderText(this.readText()));
			case "textbf":
				return ordinary(`<mrow class="markdown-bold">${renderText(this.readText())}</mrow>`);
			case "textit":
				return ordinary(`<mrow class="markdown-italic">${renderText(this.readText())}</mrow>`);
			case "operatorname": {
				const hasLimits = this.source[this.position] === "*";
				if (hasLimits) this.position++;
				const text = this.readText().trim();
				return hasLimits ? renderLimitFunction(text) : { html: renderName(text), type: "op" };
			}
			case "ce":
				return ordinary(new LatexParser(chemistryToLatex(this.readText())).parse());
			case "overset":
			case "stackrel":
			case "underset": {
				const mark = this.parseArgument();
				const base = this.parseArgument();
				const element = name === "underset" ? "munder" : "mover";
				return { html: `<${element}>${base}${mark}</${element}>`, type: /^(?:<mrow>)?<mo\b/.test(base) ? "rel" : "ord" };
			}
			case "not": {
				this.skipSpace();
				const { html, type } = this.parseAtom();
				return { html: html.replace(/(?=<\/m\w+>$)/, "̸"), type };
			}
			case "bmod":
				return { html: operator("mod"), type: "bin" };
			case "pmod":
				return ordinary(
					`${renderSpace(0.5)}<mrow>${operator("(", PLAIN)}${renderName("mod")}${renderSpace(0.25)}${this.parseArgument()}${operator(")", PLAIN)}</mrow>`,
				);
			case "overline":
			case "underline":
				// Math fonts have no line that stretches, so the stylesheet draws it.
				return ordinary(`<mrow class="markdown-math-${name}">${this.parseArgument()}</mrow>`);
			case "phantom":
				return ordinary(`<mphantom>${this.parseArgument()}</mphantom>`);
			case "boxed":
				return ordinary(`<mtable class="markdown-math-boxed" displaystyle="true"><mtr><mtd>${this.parseArgument()}</mtd></mtr></mtable>`);
			case "displaystyle":
				return ordinary(`<mstyle displaystyle="true">${this.parseRow()}</mstyle>`);
			case "textstyle":
				return ordinary(`<mstyle displaystyle="false">${this.parseRow()}</mstyle>`);
			default:
				throw new SourceError(`Unknown command \\${name}.`);
		}
	}

	private parseInFont(font: MathFont): Atom {
		const outer = this.font;
		this.font = font;
		const html = this.parseArgument();
		this.font = outer;
		return ordinary(html);
	}

	private parseAccent(name: string): Atom {
		const { mark, isWide = false, isBelow = false } = ACCENTS.get(name) ?? { mark: "" };
		const element = isBelow ? "munder" : "mover";
		// Not marked as accents, because browsers then draw them into the letter.
		const html = `<${element}>${this.parseArgument()}${operator(mark, `stretchy="${isWide}"`)}</${element}>`;
		return { html, type: "ord", limits: name.endsWith("brace") ? "always" : undefined };
	}

	/** `\xrightarrow[below]{above}` */
	private parseLabelledArrow(arrow: string): Atom {
		const pad = (html: string) => `<mrow>${renderSpace(0.6)}${html}${renderSpace(0.6)}</mrow>`;
		const line = operator(arrow, 'stretchy="true" lspace="0" rspace="0"');
		const below = this.parseOptional();
		const above = pad(this.parseArgument());
		const html = below ? `<munderover>${line}${pad(below)}${above}</munderover>` : `<mover>${line}${above}</mover>`;
		return { html: `${renderSpace(0.2778)}${html}${renderSpace(0.2778)}`, type: "rel" };
	}

	/** `\left( … \middle| … \right)` */
	private parseFenced(): Atom {
		const open = this.readDelimiter();
		let content = this.parseRow();
		while (this.takeCommand("middle")) {
			content += operator(this.readDelimiter(), 'stretchy="true" symmetric="true"') + this.parseRow();
		}
		if (!this.takeCommand("right")) throw new SourceError("A \\left has no \\right.");
		return renderFenced(open, content, this.readDelimiter());
	}

	private readDelimiter(): string {
		this.skipSpace();
		const text = this.source[this.position] === "\\" ? `\\${this.readCommand()}` : this.readCharacter();
		const delimiter = DELIMITERS.get(text);
		if (delimiter === undefined) throw new SourceError(`"${text}" is not a bracket.`);
		return delimiter;
	}

	/* === Environments === */

	private parseEnvironment(): Atom {
		const name = this.readText();
		const fences = MATRIX_FENCES.get(name);
		if (fences) return renderFenced(fences[0], renderTable(this.parseTable(name), "matrix"), fences[1]);

		switch (name.replace(/\*$/, "")) {
			case "cases":
				return renderFenced("{", renderTable(this.parseTable(name), "cases"), "");
			case "array": {
				const columns = this.readText();
				return ordinary(renderTable(this.parseTable(name), "matrix", columns));
			}
			case "align":
			case "aligned":
			case "split":
			case "equation":
				return ordinary(renderTable(this.parseTable(name, true), "aligned"));
			case "gather":
			case "gathered":
				return ordinary(renderTable(this.parseTable(name), "gathered"));
			default:
				throw new SourceError(`Unknown environment "${name}".`);
		}
	}

	private parseTable(name: string, isAligned = false): string[][] {
		const wasTight = this.isTight;
		this.isTight = false;
		const rows = this.nest(() => this.parseCells(isAligned));
		this.isTight = wasTight;
		if (!this.takeCommand("end")) throw new SourceError(`\\begin{${name}} has no \\end{${name}}.`);
		const end = this.readText();
		if (end !== name) throw new SourceError(`\\begin{${name}} ends with \\end{${end}}.`);
		return rows;
	}

	/** Cells separated by `&`, in rows separated by `\\`. */
	private parseCells(isAligned: boolean): string[][] {
		const rows: string[][] = [[]];
		for (;;) {
			const row = rows.at(-1) ?? [];
			// What is right of an `&` continues what is left of it, so a minus there is an operator.
			row.push(this.parseRow(undefined, isAligned && row.length % 2 === 1 ? "ord" : null));
			if (this.source[this.position] === "&") {
				this.position++;
			} else if (this.source.startsWith("\\\\", this.position)) {
				this.position += 2;
				rows.push([]);
			} else {
				break;
			}
		}
		// `\\` after the last row starts no new one.
		if (rows.length > 1 && rows.at(-1)?.every((cell) => cell === "")) rows.pop();
		return rows;
	}

	/* === Letters and numbers === */

	private renderNumber(number: string): Atom {
		return ordinary(`<mn>${[...number].map((digit) => toAlphabet(digit, this.font)).join("")}</mn>`);
	}

	private renderLetters(letters: string): Atom {
		return ordinary(this.font === "normal" ? renderName(letters) : `<mi>${toAlphabet(letters, this.font)}</mi>`);
	}

	/* === Reading the source === */

	private read(pattern: RegExp): string {
		pattern.lastIndex = this.position;
		const text = pattern.exec(this.source)?.[0] ?? "";
		this.position += text.length;
		return text;
	}

	private readCharacter(): string {
		const code = this.source.codePointAt(this.position);
		if (code === undefined) throw new SourceError("The formula ends too early.");
		const character = String.fromCodePoint(code);
		this.position += character.length;
		return character;
	}

	private readCommand(): string {
		const command = this.read(COMMAND_PATTERN);
		if (command === "") throw new SourceError("The formula ends with a \\.");
		return command.slice(1).replace(/^\s$/, " ");
	}

	private takeCommand(name: string): boolean {
		this.skipSpace();
		const command = `\\${name}`;
		if (!this.source.startsWith(command, this.position)) return false;
		if (/[a-zA-Z]/.test(this.source[this.position + command.length] ?? "")) return false;
		this.position += command.length;
		return true;
	}

	private skipSpace(): void {
		while (/\s/.test(this.source[this.position] ?? "")) this.position++;
	}

	private unexpected(): SourceError {
		const [text = ""] = /^(?:\\[a-zA-Z]+|\\?[^])/u.exec(this.source.slice(this.position)) ?? [];
		if (text === "}") return new SourceError("There is a } without a {.");
		if (text === "\\right") return new SourceError("A \\right has no \\left.");
		return new SourceError(`${text} is not possible here.`);
	}
}

function ordinary(html: string): Atom {
	return { html, type: "ord" };
}

function operator(text: string, attributes = ""): string {
	return `<mo${attributes && ` ${attributes}`}>${escapeHtml(text)}</mo>`;
}

function renderSymbol(character: string, type: AtomType): Atom {
	if (type === "open" || type === "close") return { html: operator(character, PLAIN), type };
	// Vertical arrows would grow with what is next to them.
	if (type === "rel") return { html: operator(character, 'stretchy="false"'), type };
	return { html: operator(character), type, limits: type === "big" && !/[∫∬∭∮]/.test(character) ? "display" : undefined };
}

function renderLimitFunction(name: string): Atom {
	return { html: operator(name, 'movablelimits="true" lspace="0" rspace="0"'), type: "op", limits: "display" };
}

/** Upright letters. The browser only makes single ones italic. */
function renderName(name: string): string {
	return `<mi${[...name].length === 1 ? ' mathvariant="normal"' : ""}>${escapeHtml(name)}</mi>`;
}

function renderText(text: string): string {
	const plain = text.replace(/\\([%$&#_{}])|[{}]/g, "$1");
	// MathML drops spaces at the ends.
	return `<mtext>${escapeHtml(plain).replace(/^\s+|\s+$|~/g, " ")}</mtext>`;
}

function renderSpace(width: number): string {
	return `<mspace width="${width}em"></mspace>`;
}

/** Takes away the space that the browser would put around an operator. */
function removeSpacing(html: string): string {
	return html.replace(/^<mo\b(?![^>]*lspace)/, '<mo lspace="0" rspace="0"');
}

function renderFenced(open: string, content: string, close: string): Atom {
	const fence = (character: string, form: string) =>
		character && operator(character, `stretchy="true" symmetric="true" fence="true" form="${form}"`);
	return { html: `<mrow>${fence(open, "prefix")}<mrow>${content}</mrow>${fence(close, "postfix")}</mrow>`, type: "fenced" };
}

type TableKind = "matrix" | "cases" | "aligned" | "gathered";

const COLUMN_CLASSES: Readonly<Record<string, string>> = { l: "markdown-math-left", r: "markdown-math-right" };

/** `columns` is the argument of an `array`: `l`, `c` or `r` for each column, and `|` for a line between two. */
function renderTable(rows: readonly (readonly string[])[], kind: TableKind, columns = ""): string {
	const layout = [...columns.matchAll(/(\|?)\s*([lcr])/g)];
	const getClass = (column: number): string => {
		if (kind === "aligned") return column % 2 === 0 ? "markdown-math-right" : "markdown-math-left";
		if (kind === "cases") return "markdown-math-left";
		const [, line, align = ""] = layout[column] ?? [];
		return [COLUMN_CLASSES[align], line && "markdown-math-divider"].filter(Boolean).join(" ");
	};

	const width = Math.max(...rows.map((row) => row.length));
	const body = rows.map((row) => {
		const cells = Array.from({ length: width }, (_, column) => {
			const name = getClass(column);
			return `<mtd${name && ` class="${name}"`}><mrow>${row[column] ?? ""}</mrow></mtd>`;
		});
		return `<mtr>${cells.join("")}</mtr>`;
	});
	const style = kind === "aligned" || kind === "gathered" ? ' displaystyle="true"' : "";
	return `<mtable class="markdown-math-${kind}"${style}>${body.join("")}</mtable>`;
}
