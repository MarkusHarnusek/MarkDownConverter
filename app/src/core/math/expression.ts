import { SourceError } from "../source-error.ts";

/*
 * Expressions such as `2x + sin(x)/3`, for graphs, ranges and coordinates. A small parser of its
 * own: what authors write is never run as code.
 */

/** An expression that can be calculated, and typeset. */
export interface Expression {
	/** `x` is the value of the variable, if the expression has one. */
	evaluate(x: number): number;
	latex: string;
}

/** How tightly the parts of an expression hold together, to know where LaTeX needs brackets. */
const SUM = 1;
const PRODUCT = 2;
const POWER = 3;
const VALUE = 4;

interface Term extends Expression {
	strength: number;
}

const CONSTANTS: ReadonlyMap<string, readonly [value: number, latex: string]> = new Map([
	["pi", [Math.PI, "\\pi"]],
	["π", [Math.PI, "\\pi"]],
	["tau", [2 * Math.PI, "\\tau"]],
	["e", [Math.E, "e"]],
	["inf", [Infinity, "\\infty"]],
	["∞", [Infinity, "\\infty"]],
]);

interface MathFunction {
	calculate(...values: number[]): number;
	/** The LaTeX of a call. Without it, the name is set upright in front of the brackets. */
	typeset?(argument: string): string;
	/** The number of arguments, when it is not one. */
	minimum?: number;
}

const FUNCTIONS: ReadonlyMap<string, MathFunction> = new Map(Object.entries<MathFunction>({
	sin: { calculate: Math.sin },
	cos: { calculate: Math.cos },
	tan: { calculate: Math.tan },
	asin: { calculate: Math.asin, typeset: (x) => `\\arcsin${bracket(x)}` },
	acos: { calculate: Math.acos, typeset: (x) => `\\arccos${bracket(x)}` },
	atan: { calculate: Math.atan, typeset: (x) => `\\arctan${bracket(x)}` },
	arcsin: { calculate: Math.asin },
	arccos: { calculate: Math.acos },
	arctan: { calculate: Math.atan },
	sinh: { calculate: Math.sinh },
	cosh: { calculate: Math.cosh },
	tanh: { calculate: Math.tanh },
	exp: { calculate: Math.exp, typeset: (x) => `e^{${x}}` },
	ln: { calculate: Math.log },
	log: { calculate: Math.log10 },
	log2: { calculate: Math.log2, typeset: (x) => `\\log_2${bracket(x)}` },
	sqrt: { calculate: Math.sqrt, typeset: (x) => `\\sqrt{${x}}` },
	cbrt: { calculate: Math.cbrt, typeset: (x) => `\\sqrt[3]{${x}}` },
	abs: { calculate: Math.abs, typeset: (x) => `\\left|${x}\\right|` },
	floor: { calculate: Math.floor, typeset: (x) => `\\left\\lfloor ${x}\\right\\rfloor` },
	ceil: { calculate: Math.ceil, typeset: (x) => `\\left\\lceil ${x}\\right\\rceil` },
	round: { calculate: Math.round },
	sign: { calculate: Math.sign },
	min: { calculate: Math.min, minimum: 2 },
	max: { calculate: Math.max, minimum: 2 },
}));
const LATEX_NAMES: ReadonlySet<string> = new Set("sin cos tan arcsin arccos arctan sinh cosh tanh ln log min max".split(" "));

const MAX_DEPTH = 60;
const MAX_LENGTH = 1000;
const NUMBER_PATTERN = /\s*(\d+(?:\.\d+)?(?:e[+-]?\d+)?|\.\d+)/iy;
const NAME_PATTERN = /\s*(log2(?=\s*[(^])|[a-zπ∞]+)/iy;

/** Reads an expression. `variable` is the letter it may contain; without one it is a plain number. */
export function parseExpression(text: string, variable: string | null = null): Expression {
	return new ExpressionParser(text, variable).parse();
}

/** The value of an expression without a variable, such as `3`, `-pi/2` or `sqrt(2)`. */
export function evaluateNumber(text: string): number {
	const value = parseExpression(text).evaluate(NaN);
	if (Number.isNaN(value)) throw new SourceError(`"${text.trim()}" has no value.`);
	return value;
}

/** A range such as `-5..5`, `0..2pi` or `-inf..3`. Returns null when the text has no `..`. */
export function parseRange(text: string): { from: number; to: number } | null {
	const parts = text.split("..");
	if (parts.length !== 2) return null;
	const [from = 0, to = 0] = parts.map(evaluateNumber);
	if (from >= to) throw new SourceError(`The range ${text.trim()} must go from the smaller to the larger number.`);
	if (!Number.isFinite(from) || !Number.isFinite(to)) throw new SourceError(`The range ${text.trim()} must be finite.`);
	return { from, to };
}

/** Splits at a separator that is not inside brackets, and trims the parts. */
export function splitArguments(text: string, separator = ","): string[] {
	const parts = [""];
	let depth = 0;
	for (const character of text) {
		if ("([{".includes(character)) depth++;
		if (")]}".includes(character)) depth--;
		if (character === separator && depth <= 0) parts.push("");
		else parts[parts.length - 1] += character;
	}
	return parts.map((part) => part.trim());
}

function bracket(latex: string): string {
	return latex.includes("\\frac") ? `\\left(${latex}\\right)` : `(${latex})`;
}

class ExpressionParser {
	private readonly source: string;
	private readonly variable: string | null;
	private position = 0;
	private depth = 0;
	/** How many `|…|` are open: inside one, a `|` closes it. */
	private openBars = 0;

	constructor(source: string, variable: string | null) {
		this.source = source;
		this.variable = variable;
	}

	parse(): Expression {
		if (this.source.trim() === "") throw new SourceError("An expression is missing.");
		if (this.source.length > MAX_LENGTH) throw new SourceError("The expression is too long.");
		const term = this.parseSum();
		const rest = this.source.slice(this.position).trim();
		if (rest) throw new SourceError(`"${rest}" is not possible here, in "${this.source.trim()}".`);
		return term;
	}

	private parseSum(): Term {
		if (++this.depth > MAX_DEPTH) throw new SourceError("The expression is nested too deeply.");
		let left = this.parseProduct();
		for (let sign = this.take("+-"); sign; sign = this.take("+-")) {
			const a = left;
			const b = this.parseProduct();
			// `a - -b` and `a - (b + c)` need brackets around the second value.
			const right = b.latex.startsWith("-") || (sign === "-" && b.strength === SUM) ? bracket(b.latex) : b.latex;
			const evaluate = sign === "+" ? (x: number) => a.evaluate(x) + b.evaluate(x) : (x: number) => a.evaluate(x) - b.evaluate(x);
			left = { evaluate, latex: `${a.latex} ${sign} ${right}`, strength: SUM };
		}
		this.depth--;
		return left;
	}

	/** `2x` and `3(x + 1)` multiply too. */
	private parseProduct(): Term {
		let left = this.parseSigned();
		for (;;) {
			const sign = this.take("*·/");
			if (!sign && !this.startsValue()) return left;
			const a = left;
			const b = sign ? this.parseSigned() : this.parsePower();
			if (sign === "/") {
				left = { evaluate: (x) => a.evaluate(x) / b.evaluate(x), latex: `\\frac{${a.latex}}{${b.latex}}`, strength: PRODUCT };
			} else {
				const isNegative = b.latex.startsWith("-");
				const right = isNegative ? `(${b.latex})` : group(b, PRODUCT);
				const needsDot = /^[\d.]/.test(right) || (sign !== "" && !/^[a-z\\(]/.test(right));
				const latex = `${group(a, PRODUCT)}${needsDot ? " \\cdot " : " "}${right}`;
				left = { evaluate: (x) => a.evaluate(x) * b.evaluate(x), latex, strength: PRODUCT };
			}
		}
	}

	/** A sign counts for the whole power behind it: `-x^2` is `-(x^2)`. */
	private parseSigned(): Term {
		const sign = this.take("+-");
		if (!sign) return this.parsePower();
		if (++this.depth > MAX_DEPTH) throw new SourceError("The expression is nested too deeply.");
		const term = this.parseSigned();
		this.depth--;
		return sign === "+" ? term : { evaluate: (x) => -term.evaluate(x), latex: `-${group(term, PRODUCT)}`, strength: PRODUCT };
	}

	private parsePower(): Term {
		const base = this.parseValue();
		if (!this.take("^")) return base;
		const exponent = this.parseSigned();
		return {
			evaluate: (x) => base.evaluate(x) ** exponent.evaluate(x),
			latex: `${group(base, VALUE)}^{${exponent.latex}}`,
			strength: POWER,
		};
	}

	private parseValue(): Term {
		const number = this.read(NUMBER_PATTERN);
		if (number) {
			const value = Number(number);
			return { evaluate: () => value, latex: number.replace(/e\+?(-?\d+)/i, " \\cdot 10^{$1}"), strength: /e/i.test(number) ? PRODUCT : VALUE };
		}
		if (this.take("(")) {
			const term = this.parseSum();
			this.expect(")");
			return term;
		}
		if (this.take("|")) {
			this.openBars++;
			const term = this.parseSum();
			this.expect("|");
			this.openBars--;
			return { evaluate: (x) => Math.abs(term.evaluate(x)), latex: `\\left|${term.latex}\\right|`, strength: VALUE };
		}
		return this.parseName();
	}

	/** The longest name that fits, so that `xsin(x)` is x times sin(x). */
	private parseName(): Term {
		const letters = this.read(NAME_PATTERN);
		if (letters === "") {
			const rest = this.source.slice(this.position).trim();
			throw new SourceError(rest ? `"${rest}" is not possible here, in "${this.source.trim()}".` : `"${this.source.trim()}" ends too early.`);
		}
		const end = this.position;

		for (let length = letters.length; length > 0; length--) {
			const exact = letters.slice(0, length);
			const name = exact.toLowerCase();
			const definition = FUNCTIONS.get(name);
			const constant = CONSTANTS.get(name);
			this.position = end - letters.length + length;
			if (exact === this.variable) return { evaluate: (x) => x, latex: exact, strength: VALUE };
			if (definition) return this.parseCall(name, definition);
			if (constant) return { evaluate: () => constant[0], latex: constant[1], strength: VALUE };
		}
		const known = this.variable ? ` The variable is ${this.variable}.` : "";
		throw new SourceError(`Unknown name "${letters}".${known}`);
	}

	/** `sin(x)`, or `sin^2(x)`. */
	private parseCall(name: string, { calculate, typeset, minimum = 1 }: MathFunction): Term {
		const exponent = this.take("^") ? this.parseValue() : null;
		if (!this.take("(")) throw new SourceError(`${name} needs brackets, such as ${name}(${this.variable ?? 2}).`);
		const values = [this.parseSum()];
		while (this.take(",")) values.push(this.parseSum());
		this.expect(")");
		if (minimum === 1 ? values.length !== 1 : values.length < minimum) {
			throw new SourceError(`${name} needs ${minimum === 1 ? "one value" : `at least ${minimum} values`}.`);
		}

		const list = values.map(({ latex }) => latex).join(", ");
		const command = LATEX_NAMES.has(name) ? `\\${name}` : `\\operatorname{${name}}`;
		const call = (x: number) => calculate(...values.map((value) => value.evaluate(x)));
		if (!exponent) {
			return { evaluate: call, latex: typeset ? typeset(list) : `${command}${bracket(list)}`, strength: name === "exp" ? POWER : VALUE };
		}
		return {
			evaluate: (x) => call(x) ** exponent.evaluate(x),
			latex: typeset ? `\\left(${typeset(list)}\\right)^{${exponent.latex}}` : `${command}^{${exponent.latex}}${bracket(list)}`,
			strength: POWER,
		};
	}

	/** Whether a value follows directly, which multiplies: `2x`. */
	private startsValue(): boolean {
		return /^\s*(?:[a-zπ∞\d.(]|\|)/i.test(this.source.slice(this.position)) && !(this.openBars > 0 && this.peek() === "|");
	}

	private peek(): string {
		return this.source.slice(this.position).trimStart()[0] ?? "";
	}

	/** Takes the next character when it is one of `characters`, and otherwise returns "". */
	private take(characters: string): string {
		const next = this.peek().replace("−", "-");
		if (next === "" || !characters.includes(next)) return "";
		this.position = this.source.length - this.source.slice(this.position).trimStart().length + 1;
		return next;
	}

	private expect(character: string): void {
		if (!this.take(character)) throw new SourceError(`A ${character} is missing in "${this.source.trim()}".`);
	}

	private read(pattern: RegExp): string {
		pattern.lastIndex = this.position;
		const match = pattern.exec(this.source);
		if (match) this.position = pattern.lastIndex;
		return match?.[1] ?? "";
	}
}

/** The LaTeX of a term, in brackets when it holds together less tightly than what is around it. */
function group({ latex, strength }: Term, minimum: number): string {
	return strength < minimum ? bracket(latex) : latex;
}
