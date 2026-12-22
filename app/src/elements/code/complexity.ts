import type { Section } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { escapeHtml } from "../../core/escape.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { splitArguments } from "../../core/math/expression.ts";
import { latexToMathml } from "../../core/math/latex.ts";
import { SourceError } from "../../core/source-error.ts";

/** What a complexity without a name is, by its place in the brackets. */
const POSITIONAL_LABELS = ["Time", "Space"];

/** `worst = O(n^2)`. */
const NAMED_PATTERN = /^([a-zA-Z][\w ]*?)\s*=\s*(.+)$/;

/**
 * `#bigo(O(n log n), O(n)) text`: badges for the time and space an algorithm needs, followed by
 * the text. Each can also be named: `#bigo(best = O(n), worst = O(n^2))`.
 */
export function renderComplexity({ tag, line }: Section, context: ConversionContext): string {
	const parts = splitArguments(tag.options ?? "").filter((part) => part !== "");
	if (parts.length === 0) {
		context.report(line, "This #bigo is empty. Write the complexity in its brackets, such as #bigo(O(n log n)).");
	}

	const badges = parts.map((part, i) => {
		const [, name, value = part] = NAMED_PATTERN.exec(part) ?? [];
		const label = name ? name.charAt(0).toUpperCase() + name.slice(1) : (POSITIONAL_LABELS[i] ?? "Complexity");
		return (
			`<span class="markdown-complexity-badge"><span class="markdown-complexity-label">${escapeHtml(label)}</span>` +
			`<span class="markdown-complexity-value">${renderValue(value, line, context)}</span></span>`
		);
	});
	const text = tag.content && ` <span class="markdown-complexity-text">${parseEscapedInline(tag.content)}</span>`;
	return `<p class="markdown-complexity">${badges.join(" ")}${text}</p>`;
}

/**
 * A formula: `O(n log n)` is read as LaTeX, with `log`, `ln` and `lg` as functions. With dollars
 * in it, it is markdown.
 */
function renderValue(value: string, line: number, context: ConversionContext): string {
	if (value.includes("$")) return parseEscapedInline(value);
	try {
		return latexToMathml(complexityToLatex(value));
	} catch (error) {
		if (!(error instanceof SourceError)) throw error;
		context.report(line, `"${value}" cannot be read as a formula: ${error.message}`);
		return escapeHtml(value);
	}
}

function complexityToLatex(value: string): string {
	return value
		.replace(/(?<!\\)\b(log|ln|lg)\b/g, "\\$1 ")
		.replace(/\*/g, "\\cdot ")
		.replace(/\bsqrt\(([^()]*)\)/g, "\\sqrt{$1}");
}
