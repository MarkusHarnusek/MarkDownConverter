import { SourceError } from "../source-error.ts";

const ARROWS: Readonly<Record<string, { plain: string; labelled: string }>> = {
	"->": { plain: "\\longrightarrow", labelled: "\\xrightarrow" },
	"→": { plain: "\\longrightarrow", labelled: "\\xrightarrow" },
	"<-": { plain: "\\longleftarrow", labelled: "\\xleftarrow" },
	"<->": { plain: "\\longleftrightarrow", labelled: "\\xleftrightarrow" },
	"<=>": { plain: "\\rightleftharpoons", labelled: "\\xrightleftharpoons" },
	"⇌": { plain: "\\rightleftharpoons", labelled: "\\xrightleftharpoons" },
};

/** What an equation is made of. The first pattern that matches counts, so `(aq)` is not a group. */
const TOKEN_PATTERN = new RegExp(
	[
		/(?<space>\s+)/,
		/(?<arrow><=>|<->|->|<-|→|⇌)(?:\[(?<above>[^\]]*)\])?(?:\[(?<below>[^\]]*)\])?/,
		/(?<state>\((?:aq|s|l|g)\))/,
		/(?<fraction>\d+\/\d+)/,
		/(?<number>\d+(?:\.\d+)?)/,
		/(?<script>[\^_])(?:\{(?<braced>[\w+-]*)\}|(?<bare>\d*[+-]|\d+))/,
		/(?<element>[A-Z][a-z]?)/,
		/(?<letters>[a-zα-ω]+)/,
		/(?<open>[([])/,
		/(?<close>[)\]])/,
		/(?<sign>[+-])/,
		/(?<dot>[*·.])/,
		/(?<bond>[=#≡])/,
		/(?<gas>\^)(?=\s|$)/,
	]
		.map(({ source }) => source)
		.join("|"),
	"y",
);

/** Turns an equation such as `2H2 + O2 -> 2H2O` into LaTeX. */
export function chemistryToLatex(text: string): string {
	const source = text.trim();
	if (source === "") throw new SourceError("The equation is empty.");
	let latex = "";
	let openBrackets = 0;
	/** Whether what came last is part of a formula, so that a number behind it is an index. */
	let isInFormula = false;

	for (let position = 0; position < source.length; ) {
		TOKEN_PATTERN.lastIndex = position;
		const token: Record<string, string | undefined> | undefined = TOKEN_PATTERN.exec(source)?.groups;
		if (!token) {
			throw new SourceError(`"${String.fromCodePoint(source.codePointAt(position) ?? 0)}" is not possible in an equation.`);
		}
		position = TOKEN_PATTERN.lastIndex;
		const isLast = /^(?:[\s)\]]|$)/.test(source.slice(position, position + 1));
		const wasInFormula: boolean = isInFormula;
		isInFormula = false;

		if (token.arrow) {
			latex += renderArrow(token.arrow, token.above ?? "", token.below ?? "");
		} else if (token.state) {
			latex += `\\,\\mathrm{${token.state}}`;
			isInFormula = true;
		} else if (token.fraction) {
			latex += `\\tfrac{${token.fraction.replace("/", "}{")}}\\,`;
		} else if (token.number) {
			latex += wasInFormula ? `_{${token.number}}` : `${token.number}\\,`;
			isInFormula = wasInFormula;
		} else if (token.script) {
			// In front of a formula, these are the mass and atomic number: ^{14}_{6}C.
			latex += `${wasInFormula ? "" : "{}"}${token.script}{\\mathrm{${(token.braced ?? token.bare ?? "").replaceAll("_", "")}}}`;
			isInFormula = true;
		} else if (token.element) {
			latex += `\\mathrm{${token.element}}`;
			isInFormula = true;
		} else if (token.letters) {
			// A `v` alone is a precipitate; letters in a formula are an index, as in CnH2n.
			const isPrecipitate: boolean = token.letters === "v" && !wasInFormula && isLast;
			latex += isPrecipitate ? "{\\downarrow}" : wasInFormula ? `_{${token.letters}}` : `\\mathrm{${token.letters}}`;
			isInFormula = !isPrecipitate;
		} else if (token.open) {
			openBrackets++;
			latex += token.open;
		} else if (token.close) {
			if (--openBrackets < 0) throw new SourceError(`There is a ${token.close} without an opening bracket.`);
			latex += token.close;
			isInFormula = true;
		} else if (token.sign) {
			// Directly behind a formula, with nothing after it, a sign is a charge.
			const isCharge: boolean = wasInFormula && isLast;
			latex += isCharge ? `^{${token.sign}}` : token.sign === "+" ? " + " : "{-}";
			isInFormula = isCharge;
		} else if (token.dot) {
			latex += " \\cdot ";
		} else if (token.bond) {
			latex += token.bond === "=" ? "{=}" : "{\\equiv}";
		} else if (token.gas) {
			latex += "{\\uparrow}";
		}
	}
	if (openBrackets > 0) throw new SourceError("A closing bracket is missing.");
	return latex;
}

/** The conditions of a reaction go above and below its arrow: formulas such as `MnO2`, or any text. */
function renderArrow(arrow: string, above: string, below: string): string {
	const { plain = "", labelled = "" } = ARROWS[arrow] ?? {};
	if (!above && !below) return ` ${plain} `;
	const label = (text: string) =>
		/^[A-Z][\w()+-]*\d[\w()+-]*$/.test(text) ? chemistryToLatex(text) : text && `\\text{${text.replace(/[\\{}]/g, "")}}`;
	return `${labelled}${below && `[${label(below)}]`}{${label(above)}}`;
}
