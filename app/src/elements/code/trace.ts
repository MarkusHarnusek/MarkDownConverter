import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { escapeHtml } from "../../core/escape.ts";
import { splitArguments } from "../../core/math/expression.ts";
import { SourceError, atLine } from "../../core/source-error.ts";
import { readLines, renderFramed } from "../frame.ts";

/** `3: i = 0, sum = 0`: the line of the code is optional. */
const ROW_PATTERN = /^(?:(\d+)\s*:\s*)?(.*)$/;

interface Step {
	line: string | null;
	values: ReadonlyMap<string, string>;
}

/**
 * `#trace`: the values of variables step by step, one step per line. A column per variable, in
 * the order they first appear. A value that a step sets stands out; one it keeps is muted.
 */
export function renderTrace(block: Block, context: ConversionContext): string {
	return renderFramed("trace", block, context, () => {
		const steps = readLines(block).map(({ text, line }) => atLine(line, () => parseStep(text)));
		if (steps.length === 0) throw new SourceError("This #trace has no steps. Write one per line, such as i = 0, sum = 0.");

		const names = [...new Set(steps.flatMap(({ values }) => [...values.keys()]))];
		const hasLines = steps.some(({ line }) => line !== null);
		const header = (text: string, extra = "") => `<th class="markdown-table-header${extra}" scope="col">${text}</th>`;
		const headers = [
			header("Step"),
			...(hasLines ? [header("Line")] : []),
			...names.map((name) => header(escapeHtml(name), " markdown-trace-name")),
		];

		const current = new Map<string, string>();
		const rows = steps.map(({ line, values }, i) => {
			const cells = names.map((name) => {
				const value = values.get(name);
				if (value !== undefined) current.set(name, value);
				const kept = current.get(name);
				if (kept === undefined) return `<td class="markdown-table-cell"></td>`;
				const state = value === undefined ? "kept" : "set";
				return `<td class="markdown-table-cell markdown-trace-value markdown-trace-${state}">${escapeHtml(kept)}</td>`;
			});
			const lineCell = hasLines ? [`<td class="markdown-table-cell markdown-trace-line">${line ?? ""}</td>`] : [];
			return `<tr class="markdown-table-row"><td class="markdown-table-cell markdown-trace-step">${i + 1}</td>${[...lineCell, ...cells].join("")}</tr>`;
		});

		return (
			`<table class="markdown-table markdown-trace"><thead><tr class="markdown-table-row">${headers.join("")}</tr></thead>` +
			`<tbody>${rows.join("")}</tbody></table>`
		);
	});
}

function parseStep(text: string): Step {
	const [, line = null, assignments = ""] = ROW_PATTERN.exec(text) ?? [];
	const values = new Map<string, string>();
	for (const assignment of splitArguments(assignments).filter((part) => part !== "")) {
		const equals = assignment.indexOf("=");
		const name = assignment.slice(0, equals).trim();
		if (equals === -1 || name === "") {
			throw new SourceError(`"${assignment}" is not a value of a variable. Write it as name = value, such as i = 0.`);
		}
		values.set(name, assignment.slice(equals + 1).trim());
	}
	if (values.size === 0) throw new SourceError(`"${text}" sets no variable. Write name = value, such as i = 0.`);
	return { line, values };
}
