import type { Section } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { splitArguments } from "../../core/math/expression.ts";
import { latexToMathml } from "../../core/math/latex.ts";
import { nameToLatex, parseLogic } from "../../core/math/logic.ts";
import { SourceError } from "../../core/source-error.ts";
import { renderFramed } from "../frame.ts";

/** They make 32 rows. */
const MAX_VARIABLES = 5;

/** `#truth[title](A && B)`: a column per variable and per expression, and a row per combination. */
export function renderTruthTable(section: Section, context: ConversionContext): string {
	return renderFramed("truth", section, context, () => {
		const { options, content } = section.tag;
		if (content) throw new SourceError(`"${content}" is not part of the table. Write everything inside the brackets of #truth(…).`);

		const names = new Set<string>();
		const expressions = splitArguments(options ?? "").map((text) => parseLogic(text, names));
		const variables = [...names];
		if (variables.length === 0) throw new SourceError("This #truth has no variables, such as #truth(A && B).");
		if (variables.length > MAX_VARIABLES) throw new SourceError(`A truth table has up to ${MAX_VARIABLES} variables.`);

		const getClass = (kind: "header" | "cell", column: number) =>
			`markdown-table-${kind}${column >= variables.length ? " markdown-truth-result" : ""}`;
		const headers = [...variables.map(nameToLatex), ...expressions.map(({ latex }) => latex)].map(
			(latex, i) => `<th class="${getClass("header", i)}" scope="col">${latexToMathml(latex)}</th>`,
		);
		const rows = Array.from({ length: 2 ** variables.length }, (_, row) => {
			// The first variable changes slowest, like the highest bit of a number.
			const inputs = variables.map((_name, i) => ((row >> (variables.length - 1 - i)) & 1) === 1);
			const values = new Map(variables.map((name, i) => [name, inputs[i] ?? false]));
			const cells = [...inputs, ...expressions.map(({ evaluate }) => evaluate(values))].map(
				(value, i) => `<td class="${getClass("cell", i)}" data-value="${Number(value)}">${Number(value)}</td>`,
			);
			return `<tr class="markdown-table-row">${cells.join("")}</tr>`;
		});
		return (
			`<table class="markdown-table markdown-truth-table"><thead><tr class="markdown-table-row">${headers.join("")}</tr></thead>` +
			`<tbody>${rows.join("")}</tbody></table>`
		);
	});
}
