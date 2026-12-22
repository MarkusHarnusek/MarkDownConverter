import { unescapeHtml } from "../../core/escape.ts";
import { chemistryToLatex } from "../../core/math/chemistry.ts";
import { latexToMathml } from "../../core/math/latex.ts";
import { SourceError } from "../../core/source-error.ts";
import { convertUnits } from "../../core/math/units.ts";
import { renderInlineError } from "../math/error.ts";

/**
 * A formula in a line: `$x^2$`, or `$$x^2$$` for one with full-size fractions. So that prices such
 * as "$5 and $10" stay text, there is no space inside the dollars, and no digit behind the last. A
 * formula does not reach into inline code.
 */
const FORMULA = String.raw`\$\$(?:\\.|[^\\$\x60])+\$\$|\$(?![\s$])(?:\\.|[^\\$\x60])+(?<!\s)\$(?!\d)`;

/** The brackets of a tag may hold brackets, as in `#chem(Ca(OH)2)`. */
const TAG = String.raw`#(?:unit|chem)\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)`;

/** Inline code, `\$`, and formulas: what other rules must leave alone. */
export const PROTECTED_SOURCE = `\`[^\`]*\`|\\\\\\$|${FORMULA}|${TAG}`;

/** Also where a formula cannot be: images, the targets of links, HTML tags. A blank can hold one. */
const SCAN_PATTERN = new RegExp(
	String.raw`!\[[^\]]*\]\([^)]+\)|\]\([^)]*\)|\[\[[^\[\]]*\]\]|</?[a-zA-Z][^<>]*>|\{\{(?<blank>[^{}]+)\}\}|` + PROTECTED_SOURCE,
	"g",
);

/** Private use characters: around the number of a formula that is put aside, and for a `|` in one. */
const PLACEHOLDER_PATTERN = /(\d+)/g;
const HIDDEN_PIPE = "";

/** Markdown whose formulas are put aside. */
interface ProtectedText {
	text: string;
	/** Puts what they became back in their place. */
	restore(text: string): string;
}

/** Puts formulas aside before the inline rules run, which would take their `*` and `_` as markup. */
export function protectMath(text: string, render: (source: string) => string): ProtectedText {
	const formulas: string[] = [];
	const hide = (part: string): string =>
		part.replace(SCAN_PATTERN, (match: string, blank: string | undefined) => {
			if (typeof blank === "string") return `{{${hide(blank)}}}`;
			if (!/^(?:\\?\$|#)/.test(match)) return match;
			formulas.push(render(match));
			return `${formulas.length - 1}`;
		});
	return {
		text: hide(text),
		restore: (html) => html.replace(PLACEHOLDER_PATTERN, (match, index: string) => formulas[Number(index)] ?? match),
	};
}

/** Renders `$…$`, `$$…$$`, `#unit(…)` or `#chem(…)`, and turns `\$` into a dollar sign. */
export function renderInlineMath(match: string): string {
	if (match === "\\$") return "$";
	// The text may be escaped already.
	const source = unescapeHtml(match);
	try {
		if (source.startsWith("#unit(")) return latexToMathml(convertUnits(source.slice(6, -1)));
		if (source.startsWith("#chem(")) return latexToMathml(chemistryToLatex(source.slice(6, -1)));
		return latexToMathml(stripDollars(source), source.startsWith("$$") ? "display" : "inline");
	} catch (error) {
		if (!(error instanceof SourceError)) throw error;
		return renderInlineError(source, error.message);
	}
}

/** The formula without its dollars, as plain text. */
export function mathToText(match: string): string {
	return match === "\\$" ? "$" : match.startsWith("#") ? match.slice(6, -1) : stripDollars(match);
}

export function stripDollars(latex: string): string {
	return latex.trim().replace(/^(\$\$?)([^]*)\1$/, "$2").trim();
}

/** Hides the `|` in formulas, so that `$|x|$` is not split into the cells of a table. */
export function hidePipes(line: string): string {
	return line.replace(new RegExp(PROTECTED_SOURCE, "g"), (match) => (match.startsWith("`") ? match : match.replaceAll("|", HIDDEN_PIPE)));
}

export function showPipes(text: string): string {
	return text.replaceAll(HIDDEN_PIPE, "|");
}
