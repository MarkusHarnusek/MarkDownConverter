import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import type { Range } from "../svg.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { evaluateNumber, parseExpression, parseRange } from "../../core/math/expression.ts";
import { latexToMathml } from "../../core/math/latex.ts";
import { SourceError, atLine } from "../../core/source-error.ts";
import { splitPair } from "../self-test/answers.ts";
import { readLines, renderFramed } from "../frame.ts";
import {
	FIGURE_WIDTH,
	formatNumber,
	getTickStep,
	getTicks,
	renderArrowhead,
	renderCircle,
	renderPath,
	renderSvg,
	renderSvgLabel,
	renderSvgText,
} from "../svg.ts";

/** The numbers between two ends. An open end is not part of it, and neither is infinity. */
interface Interval extends Range {
	isFromOpen: boolean;
	isToOpen: boolean;
}

/** What one line of the element describes. */
interface NumberSet {
	intervals: Interval[];
	latex: string;
}

/** `[-1, 2)`, also written as `[-1, 2[`, or with a semicolon. */
const INTERVAL_PATTERN = /([[\](])([^[\](),;]+)[,;]([^[\](),;]+)([\])[])/g;
const COMPARISON_PATTERN = /<=|>=|!=|≤|≥|≠|<|>|=/g;
const COMPARISON_LATEX: Readonly<Record<string, string>> = { "<=": "\\le", ">=": "\\ge", "!=": "\\ne" };

const MARGIN = 24;
/** Each set has a lane of its own, with its label above its line. */
const LANE_HEIGHT = 44;
const LABEL_DISTANCE = 21;
/** As many as there are plot colors in the stylesheet. */
const COLOR_COUNT = 4;

/**
 * `#numline[title](-3..3) [-1, 2)`: a number line with a set of numbers on it. For several, there
 * is one per line up to `#numlinee`. Each can have a label: `x > 1 :: solution`.
 */
export function renderNumberLine(block: Block, context: ConversionContext): string {
	return renderFramed("numline", block, context, () => {
		const range = parseRange(block.tag.options ?? "");
		if (!range) throw new SourceError("This #numline needs its range, such as #numline(-3..3).");

		const sets = readLines(block).map(({ text, line }) =>
			atLine(line, () => {
				const pair = splitPair(text);
				const { intervals, latex } = readSet(pair?.left ?? text);
				return { intervals, label: pair?.right ? parseEscapedInline(pair.right) : latexToMathml(latex), text };
			}),
		);

		// A single set lies on the line itself, several lie above it.
		const isSingle = sets.length === 1;
		const axisY = sets.length === 0 ? 14 : isSingle ? LANE_HEIGHT - 8 : sets.length * LANE_HEIGHT + 8;
		const lanes = sets.map(({ intervals, label }, i) => {
			const y = isSingle ? axisY : (i + 1) * LANE_HEIGHT - 8;
			return renderSet(intervals, label, range, y, `markdown-plot-${(i % COLOR_COUNT) + 1}`);
		});

		const ends = `Number line from ${formatNumber(range.from)} to ${formatNumber(range.to)}`;
		const label = [ends, ...sets.map(({ text }) => text)].join("; ");
		return renderSvg(FIGURE_WIDTH, axisY + 32, label, renderAxis(range, axisY) + lanes.join(""));
	});
}

function toX(value: number, { from, to }: Range): number {
	return MARGIN + ((value - from) / (to - from)) * (FIGURE_WIDTH - 2 * MARGIN);
}

function renderAxis(range: Range, y: number): string {
	const [start, end] = [
		{ x: 2, y },
		{ x: FIGURE_WIDTH - 2, y },
	];
	const ticks = getTicks(range, getTickStep(range.to - range.from, 10)).map((value) => {
		const x = toX(value, range);
		return renderPath([{ x, y: y - 5 }, { x, y: y + 5 }], "markdown-figure-axis") + renderSvgText({ x, y: y + 24 }, formatNumber(value));
	});
	return (
		renderPath([start, end], "markdown-figure-axis") +
		renderArrowhead(start, end, "markdown-figure-axis-tip") +
		renderArrowhead(end, start, "markdown-figure-axis-tip") +
		ticks.join("")
	);
}

function renderSet(intervals: readonly Interval[], label: string, range: Range, y: number, color: string): string {
	const visible = intervals.filter(({ from, to }) => to >= range.from && from <= range.to);
	if (visible.length === 0) return "";
	const start = toX(Math.max(Math.min(...visible.map(({ from }) => from)), range.from), range);
	const end = toX(Math.min(Math.max(...visible.map(({ to }) => to)), range.to), range);
	return (
		visible.map((interval) => renderInterval(interval, range, y, color)).join("") +
		renderSvgLabel({ x: (start + end) / 2, y: y - LABEL_DISTANCE }, label)
	);
}

/** A thick line. A filled dot is an end that is part of it, an empty one is not. It goes on beyond the range with an arrow. */
function renderInterval({ from, to, isFromOpen, isToOpen }: Interval, range: Range, y: number, color: string): string {
	const [startsBefore, endsAfter] = [from < range.from, to > range.to];
	const start = { x: startsBefore ? 2 : toX(from, range), y };
	const end = { x: endsAfter ? FIGURE_WIDTH - 2 : toX(to, range), y };
	const renderEnd = (at: typeof start, isOpen: boolean) =>
		renderCircle(at, 5, `markdown-figure-end ${color}${isOpen ? " markdown-figure-end-open" : ""}`);
	if (from === to) return renderEnd(start, isFromOpen);
	// The line stops inside an arrowhead, so that its tip stays sharp.
	const line = [
		{ x: start.x + (startsBefore ? 6 : 0), y },
		{ x: end.x - (endsAfter ? 6 : 0), y },
	];
	return (
		renderPath(line, `markdown-figure-interval ${color}`) +
		(startsBefore ? renderArrowhead(end, start, `markdown-figure-tip ${color}`, 12) : renderEnd(start, isFromOpen)) +
		(endsAfter ? renderArrowhead(start, end, `markdown-figure-tip ${color}`, 12) : renderEnd(end, isToOpen))
	);
}

/* === Reading a set === */

/** `[-1, 2)`, `{1, 2}`, `-1 < x <= 2`, or a number. Several intervals can stand next to each other. */
function readSet(text: string): NumberSet {
	const source = text.trim();
	const numbers = /^\{(.+)\}$/.exec(source)?.[1]?.split(/[,;]/);
	if (numbers) {
		return { intervals: numbers.map(toPoint), latex: `\\{${numbers.map((number) => parseExpression(number).latex).join(", ")}\\}` };
	}

	const matches = [...source.matchAll(INTERVAL_PATTERN)];
	if (matches.length > 0 && /^[\s∪uU]*$/.test(source.replace(INTERVAL_PATTERN, ""))) {
		const intervals = matches.map(([, open, from = "", to = "", close]) => toInterval(from, to, open !== "[", close !== "]"));
		const latex = matches.map(
			([, open = "", from = "", to = "", close = ""]) => `${open}${parseExpression(from).latex}, ${parseExpression(to).latex}${close}`,
		);
		return { intervals, latex: latex.join(" \\cup ") };
	}

	if (source.search(COMPARISON_PATTERN) !== -1) return readComparison(source);
	return { intervals: [toPoint(source)], latex: parseExpression(source).latex };
}

/** `x > 1` or `-1 < x <= 2`. */
function readComparison(source: string): NumberSet {
	const invalid = new SourceError(`"${source}" is not a set of numbers. Write [-1, 2), {1, 2}, x > 1 or -1 < x <= 2.`);
	const signs = source.match(COMPARISON_PATTERN) ?? [];
	const parts = source.split(COMPARISON_PATTERN).map((part) => part.trim());
	const position = parts.findIndex((part) => /^[a-df-z]$/i.test(part));
	if (position === -1 || parts.length > 3 || (parts.length === 3 && position !== 1)) throw invalid;

	const latex = parts
		.map((part, i) => {
			const sign = signs[i] ?? "";
			return `${i === position ? part : parseExpression(part).latex} ${COMPARISON_LATEX[sign] ?? sign}`;
		})
		.join(" ");
	const result: Interval = { from: -Infinity, to: Infinity, isFromOpen: true, isToOpen: true };
	for (const [i, sign] of signs.entries()) {
		const isValueLeft = position === i + 1;
		const value = evaluateNumber(parts[isValueLeft ? i : i + 1] ?? "");
		if (/^(?:=|!=|≠)$/.test(sign)) {
			if (signs.length > 1) throw invalid;
			const intervals = sign === "=" ? [toPoint(String(value))] : [{ ...result, to: value }, { ...result, from: value }];
			return { intervals, latex };
		}
		const isOpen = sign === "<" || sign === ">";
		// `1 < x` is `x > 1`.
		if (/[<≤]/.test(sign) === isValueLeft) Object.assign(result, { from: value, isFromOpen: isOpen });
		else Object.assign(result, { to: value, isToOpen: isOpen });
	}
	const isOneSided = result.from === -Infinity || result.to === Infinity;
	if (result.from >= result.to || (signs.length === 2 && isOneSided)) throw invalid;
	return { intervals: [result], latex };
}

function toPoint(text: string): Interval {
	const value = evaluateNumber(text);
	return { from: value, to: value, isFromOpen: false, isToOpen: false };
}

function toInterval(fromText: string, toText: string, isFromOpen: boolean, isToOpen: boolean): Interval {
	const [from, to] = [evaluateNumber(fromText), evaluateNumber(toText)];
	if (from >= to) throw new SourceError(`An interval goes from the smaller to the larger number, not from ${fromText.trim()} to ${toText.trim()}.`);
	return { from, to, isFromOpen, isToOpen };
}
