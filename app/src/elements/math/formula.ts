import type { Block, Section } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { chemistryToLatex } from "../../core/math/chemistry.ts";
import { splitArguments } from "../../core/math/expression.ts";
import { latexToMathml } from "../../core/math/latex.ts";
import { MathError } from "../../core/math/math-error.ts";
import { convertUnits } from "../../core/math/units.ts";
import { stripDollars } from "../inline/math.ts";
import { renderBox } from "../knowledge/box.ts";
import { contentLines, splitPair } from "../self-test/answers.ts";
import { readLines, renderMath, renderPart } from "./frame.ts";

/* The elements that are formulas. Each turns what the author wrote into LaTeX. */

/** `$$ … $$`, on one line or several. */
export function renderFormulaBlock(source: string, line: number, isClosed: boolean, context: ConversionContext): string {
	const section: Section = { tag: { name: "", title: null, options: null, content: "" }, line, lines: [], firstLine: line };
	return renderMath("formula", section, context, () => {
		if (!isClosed) throw new MathError("This formula has no closing $$. It must come before the next blank line.");
		return latexToMathml(stripDollars(source), "block");
	});
}

/** `#unit[title](5 km/h -> m/s)` */
export function renderUnit(section: Section, context: ConversionContext): string {
	return renderMath("unit", section, context, () => latexToMathml(convertUnits(section.tag.options ?? ""), "block"));
}

/** `#chem[title](2H2 + O2 -> 2H2O)` */
export function renderChemistry(section: Section, context: ConversionContext): string {
	return renderMath("chem", section, context, () => latexToMathml(chemistryToLatex(section.tag.options ?? ""), "block"));
}

/* === #formula === */

/**
 * `#formula[name] U = R \cdot I`, and below it a legend with a line per symbol,
 * `symbol :: meaning :: unit`, ended by `#formulae`. The unit is optional.
 */
export function renderNamedFormula(block: Block, context: ConversionContext): string {
	const { title } = block.tag;
	if (!title) context.report(block.line, "This #formula has no name. Write #formula[Name] and the formula.");

	const formula: string[] = [];
	const legend: string[] = [];
	for (const { text, line } of readLines(block)) {
		const entry = splitPair(text);
		if (!entry) {
			formula.push(text);
			continue;
		}
		const [meaning, unit] = splitUnit(entry.right);
		legend.push(
			`<div class="markdown-legend-entry"><dt>${renderPart(stripDollars(entry.left), line, context)}</dt><dd>${parseEscapedInline(meaning)}</dd>` +
				`<dd class="markdown-legend-unit">${unit && renderPart(`\\mathrm{${stripDollars(unit)}}`, line, context)}</dd></div>`,
		);
	}

	// The title is on the box around both parts, so the formula itself has none.
	const untitled = { ...block, tag: { ...block.tag, title: null } };
	const content = renderMath("formula", untitled, context, () => latexToMathml(stripDollars(formula.join("\n")), "block"));
	const list = legend.length > 0 ? `<dl class="markdown-legend">${legend.join("")}</dl>` : "";
	return renderBox("formula", content + list, { title });
}

function splitUnit(text: string): [meaning: string, unit: string] {
	const pair = splitPair(text);
	return pair ? [pair.left, pair.right] : [text, ""];
}

/* === #steps === */

/** `#steps[title]` … `#stepse`: a line per step, `formula :: reason`, aligned at the relation. */
export function renderSteps(block: Block, context: ConversionContext): string {
	return renderMath("steps", block, context, () => {
		const steps = readLines(block).map(({ text, line }) => {
			const pair = splitPair(text);
			return { latex: stripDollars(pair?.left ?? text), reason: pair?.right ?? "", line };
		});
		if (steps.length === 0) throw new MathError("This #steps has no lines. Write each as formula :: reason.");

		const hasReasons = steps.some(({ reason }) => reason !== "");
		const rows = steps.map(({ latex, reason, line }) => {
			const [left, right] = splitAtRelation(latex);
			const render = (part: string) => part && renderPart(part, line, context);
			const reasonCell = hasReasons ? `<td class="markdown-derivation-reason">${parseEscapedInline(reason)}</td>` : "";
			return `<tr><td class="markdown-derivation-left">${render(left)}</td><td class="markdown-derivation-right">${render(right)}</td>${reasonCell}</tr>`;
		});
		return `<table class="markdown-derivation"><tbody>${rows.join("")}</tbody></table>`;
	});
}

const LATEX_TOKEN_PATTERN = /\\(?:[a-zA-Z]+|[^])|[^]/gu;
const RELATIONS: ReadonlySet<string> = new Set(
	"= < > ≤ ≥ ≠ ≈ ≡ \\le \\leq \\leqslant \\ge \\geq \\geqslant \\ne \\neq \\approx \\equiv \\sim \\simeq \\cong \\propto \\in".split(" "),
);
/** They only align a step that has no other relation: in `\Rightarrow x = 3`, the `=` counts. */
const ARROWS: ReadonlySet<string> = new Set(
	"→ ⇒ ⇔ \\to \\rightarrow \\Rightarrow \\Leftrightarrow \\implies \\iff \\longrightarrow \\Longrightarrow".split(" "),
);
const OPENING: ReadonlySet<string> = new Set(["(", "[", "{", "\\{", "\\left", "\\begin"]);
const CLOSING: ReadonlySet<string> = new Set([")", "]", "}", "\\}", "\\right", "\\end"]);

/** Splits a formula in front of its first relation, or at an `&`. Those in brackets do not count. */
function splitAtRelation(latex: string): [left: string, right: string] {
	let depth = 0;
	let relation = -1;
	let arrow = -1;
	for (const { 0: token, index } of latex.matchAll(LATEX_TOKEN_PATTERN)) {
		if (OPENING.has(token)) depth++;
		else if (CLOSING.has(token)) depth = Math.max(depth - 1, 0);
		else if (depth > 0) continue;
		else if (token === "&") return [latex.slice(0, index).trim(), latex.slice(index + 1).trim()];
		else if (relation === -1 && RELATIONS.has(token)) relation = index;
		else if (arrow === -1 && ARROWS.has(token)) arrow = index;
	}
	const position = relation !== -1 ? relation : arrow;
	return position === -1 ? [latex, ""] : [latex.slice(0, position).trim(), latex.slice(position).trim()];
}

/* === #matrix === */

const MATRIX_KINDS: ReadonlyMap<string, readonly [open: string, close: string]> = new Map([
	["round", ["(", ")"]],
	["square", ["[", "]"]],
	["det", ["|", "|"]],
	["plain", [".", "."]],
]);

/**
 * `#matrix(square) A =` … `#matrixe`: a line per row, with its cells separated by spaces, or by
 * commas when a cell has spaces. A `|` between two cells draws a line there. A matrix also fits on
 * the line of its tag, with `;` between the rows: `#matrix A = 1 2; 3 4`.
 */
export function renderMatrix(block: Block, context: ConversionContext): string {
	return renderMath("matrix", block, context, () => {
		const kind = (block.tag.options ?? "round").toLowerCase();
		const brackets = MATRIX_KINDS.get(kind);
		if (!brackets) throw new MathError(`"${kind}" is not a kind of matrix. Use round, square, det or plain.`);

		const [, prefix = "", firstRows = ""] = /^(.*=)?([^=]*)$/.exec(stripDollars(block.tag.content)) ?? [];
		const lines = [...firstRows.split(";"), ...contentLines(block).flatMap(({ text }) => text.split(";"))];
		const rows = lines.filter((row) => row.trim() !== "").map(splitCells);
		if (rows.length === 0) throw new MathError("This #matrix has no rows. Write one per line, such as 1 2 3.");

		const width = rows[0]?.filter((cell) => cell !== "|").length ?? 0;
		const uneven = rows.findIndex((row) => row.filter((cell) => cell !== "|").length !== width);
		if (uneven !== -1) throw new MathError(`Row ${uneven + 1} of the matrix does not have ${width} cells like the first.`);

		const columns = (rows[0] ?? []).map((cell) => (cell === "|" ? "|" : "c")).join("");
		const body = rows.map((row) => row.filter((cell) => cell !== "|").join(" & ")).join(" \\\\ ");
		return latexToMathml(`${prefix} \\left${brackets[0]}\\begin{array}{${columns}}${body}\\end{array}\\right${brackets[1]}`, "block");
	});
}

function splitCells(row: string): string[] {
	const separator = row.includes("&") ? "&" : row.includes(",") ? "," : " ";
	// With commas, a `|` stands inside a cell: `1, 2 | 3`.
	return splitArguments(row.replace(/\s+/g, " ").replaceAll(" | ", `${separator}|${separator}`), separator).filter((cell) => cell !== "");
}
