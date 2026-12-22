import { SourceError } from "../source-error.ts";

/* Logic expressions such as `A && !B`, for truth tables. */

export interface LogicExpression {
	evaluate(values: ReadonlyMap<string, boolean>): boolean;
	latex: string;
}

interface Operator {
	pattern: RegExp;
	latex: string;
	calculate(a: boolean, b: boolean): boolean;
}

/** From the loosest to the tightest. Each level goes from left to right, but `->` from right to left. */
const OPERATORS: readonly (readonly Operator[])[] = [
	[{ pattern: /<->|<=>|==|↔|⇔|\bxnor\b/iy, latex: "\\leftrightarrow", calculate: (a, b) => a === b }],
	[{ pattern: /->|=>|→|⇒/y, latex: "\\rightarrow", calculate: (a, b) => !a || b }],
	[
		{ pattern: /\|\|?|∨|\bor\b/iy, latex: "\\lor", calculate: (a, b) => a || b },
		{ pattern: /⊽|\bnor\b/iy, latex: "\\;\\overline{\\lor}\\;", calculate: (a, b) => !(a || b) },
	],
	[{ pattern: /\^|!=|⊕|\bxor\b/iy, latex: "\\oplus", calculate: (a, b) => a !== b }],
	[
		{ pattern: /&&?|∧|\band\b/iy, latex: "\\land", calculate: (a, b) => a && b },
		{ pattern: /⊼|\bnand\b/iy, latex: "\\;\\overline{\\land}\\;", calculate: (a, b) => !(a && b) },
	],
];
const RIGHT_TO_LEFT = 1;

const NOT_PATTERN = /!(?!=)|~|¬|\bnot\b/iy;
const NAME_PATTERN = /[\p{L}_][\p{L}\d_]*|[01]/uy;
const WORDS: ReadonlySet<string> = new Set(["and", "or", "xor", "xnor", "nand", "nor", "not"]);
const MAX_DEPTH = 60;
const MAX_LENGTH = 1000;

/** Reads an expression, and adds its variables to `names` in the order they appear. */
export function parseLogic(text: string, names: Set<string>): LogicExpression {
	if (text.trim() === "") throw new SourceError("An expression is missing.");
	if (text.length > MAX_LENGTH) throw new SourceError("The expression is too long.");
	let position = 0;
	let depth = 0;

	const read = (pattern: RegExp): string => {
		while (/\s/.test(text[position] ?? "")) position++;
		pattern.lastIndex = position;
		const match = pattern.exec(text)?.[0] ?? "";
		position += match.length;
		return match;
	};

	const parseLevel = (level: number): LogicExpression => {
		const operators = OPERATORS[level];
		if (!operators) return parseValue();
		let left = parseLevel(level + 1);
		for (;;) {
			const operator = operators.find(({ pattern }) => read(pattern) !== "");
			if (!operator) return left;
			const a = left;
			const b = nest(() => parseLevel(level === RIGHT_TO_LEFT ? level : level + 1));
			left = {
				evaluate: (values) => operator.calculate(a.evaluate(values), b.evaluate(values)),
				latex: `${a.latex} ${operator.latex} ${b.latex}`,
			};
		}
	};

	const parseValue = (): LogicExpression => {
		if (read(NOT_PATTERN)) {
			const term = nest(parseValue);
			return { evaluate: (values) => !term.evaluate(values), latex: `\\lnot ${term.latex}` };
		}
		if (read(/\(/y)) {
			const term = nest(() => parseLevel(0));
			if (!read(/\)/y)) throw new SourceError(`A ) is missing in "${text.trim()}".`);
			// The brackets are kept as written, also where they are not needed: they help the reader.
			return { ...term, latex: `(${term.latex})` };
		}
		const name = read(NAME_PATTERN);
		if (name === "" || WORDS.has(name.toLowerCase())) {
			const rest = text.slice(position - name.length).trim();
			throw new SourceError(rest ? `"${rest}" is not possible here, in "${text.trim()}".` : `"${text.trim()}" ends too early.`);
		}
		const constant = /^(?:1|true)$/i.test(name) ? true : /^(?:0|false)$/i.test(name) ? false : null;
		if (constant !== null) return { evaluate: () => constant, latex: constant ? "1" : "0" };
		names.add(name);
		return { evaluate: (values) => values.get(name) ?? false, latex: nameToLatex(name) };
	};

	const nest = (parse: () => LogicExpression): LogicExpression => {
		if (++depth > MAX_DEPTH) throw new SourceError("The expression is nested too deeply.");
		const term = parse();
		depth--;
		return term;
	};

	const term = parseLevel(0);
	const rest = text.slice(position).trim();
	if (rest) throw new SourceError(`"${rest}" is not possible here, in "${text.trim()}".`);
	return term;
}

/** Letters with a number, such as `x1`, get an index; longer names are set upright. */
export function nameToLatex(name: string): string {
	const [, letter, index] = /^(\p{L})_?(\d+)$/u.exec(name) ?? [];
	if (letter) return `${letter}_{${index}}`;
	return name.length === 1 ? name.replace("_", "\\_") : `\\text{${name}}`;
}
