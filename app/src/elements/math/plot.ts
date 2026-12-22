import type { Section } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import type { Expression } from "../../core/math/expression.ts";
import type { Point, Range } from "../svg.ts";
import { parseExpression, parseRange, splitArguments } from "../../core/math/expression.ts";
import { latexToMathml } from "../../core/math/latex.ts";
import { SourceError } from "../../core/source-error.ts";
import { renderFramed } from "../frame.ts";
import { FIGURE_WIDTH, formatNumber, getTickStep, getTicks, renderPath, renderSvg, renderSvgText } from "../svg.ts";

interface PlotFunction extends Expression {
	/** What is left of the `=`: `y`, or a name such as `f(x)`. */
	name: string;
	/** As written, for the description. */
	text: string;
}

/** Each function has its own color and dash pattern: `.markdown-plot-1` to `-4` in the stylesheet. */
const MAX_FUNCTIONS = 4;
const DEFAULT_RANGE: Range = { from: -10, to: 10 };

const HEIGHT = 300;
/** The part of the figure that the curves fill. Around it are the numbers of the axes. */
const AREA = { left: 44, top: 8, right: FIGURE_WIDTH - 12, bottom: HEIGHT - 26 };
const SAMPLES = 480;

/** `f(x) = …` or `y = …`. */
const DEFINITION_PATTERN = /^(y|\p{L}\(\s*([a-z])\s*\))\s*=(.*)$/iu;

/**
 * `#plot[title](sin(x), -5..5)`: up to four functions, separated by commas, then the range of x,
 * and optionally that of y.
 */
export function renderPlot(section: Section, context: ConversionContext): string {
	return renderFramed("plot", section, context, () => {
		const { options, content } = section.tag;
		if (content) throw new SourceError(`"${content}" is not part of the graph. Write everything inside the brackets of #plot(…).`);

		const functions: PlotFunction[] = [];
		const ranges: Range[] = [];
		let isInPi = false;
		for (const argument of splitArguments(options ?? "")) {
			const range = parseRange(argument);
			if (range) {
				if (ranges.length === 0) isInPi = /pi|π/i.test(argument);
				ranges.push(range);
			} else {
				functions.push(readFunction(argument));
			}
		}
		if (functions.length === 0) throw new SourceError("This #plot has no function, such as #plot(x^2, -3..3).");
		if (functions.length > MAX_FUNCTIONS) throw new SourceError(`A #plot shows up to ${MAX_FUNCTIONS} functions.`);
		if (ranges.length > 2) throw new SourceError("A #plot has one range for x, and one for y.");

		const xRange = ranges[0] ?? DEFAULT_RANGE;
		const samples = functions.map(({ evaluate }) => sample(evaluate, xRange));
		const yRange = ranges[1] ?? findYRange(samples.flat());
		const curves = functions.map(({ evaluate }, i) => renderCurve(evaluate, samples[i] ?? [], xRange, yRange, i));

		const names = functions.map(({ text }) => text).join(", ");
		const label = `Graph of ${names} for x from ${formatNumber(xRange.from)} to ${formatNumber(xRange.to)}`;
		// The inner SVG cuts off what leaves the area.
		const [width, height] = [AREA.right - AREA.left, AREA.bottom - AREA.top];
		const area =
			`<svg x="${AREA.left}" y="${AREA.top}" width="${width}" height="${height}" viewBox="${AREA.left} ${AREA.top} ${width} ${height}">` +
			`${curves.join("")}</svg>`;
		return renderSvg(FIGURE_WIDTH, HEIGHT, label, renderAxes(xRange, yRange, isInPi) + area) + renderLegend(functions);
	});
}

function readFunction(text: string): PlotFunction {
	const [, name = "y", variable = "x", definition = text] = DEFINITION_PATTERN.exec(text) ?? [];
	return { ...parseExpression(definition, variable.toLowerCase()), name, text };
}

/* === From functions to points === */

function sample(evaluate: (x: number) => number, { from, to }: Range): Point[] {
	return Array.from({ length: SAMPLES + 1 }, (_, i) => {
		const x = from + ((to - from) * i) / SAMPLES;
		return { x, y: evaluate(x) };
	});
}

/** Fits the values, but not those next to a pole: `1/x` would otherwise be a flat line. */
function findYRange(points: readonly Point[]): Range {
	const values = points
		.map(({ y }) => y)
		.filter(Number.isFinite)
		.sort((a, b) => a - b);
	const at = (position: number) => values[Math.round(position * (values.length - 1))] ?? 0;
	if (values.length === 0) throw new SourceError("The function has no values in this range.");

	let [from, to] = [at(0), at(1)];
	const [low, high] = [at(0.04), at(0.96)];
	if (high > low && to - from > 8 * (high - low)) {
		from = Math.max(from, low - (high - low) / 4);
		to = Math.min(to, high + (high - low) / 4);
	}
	// A constant has no height of its own. The smallest differences are errors of calculation.
	if (to - from <= 1e-9 * Math.max(Math.abs(from), Math.abs(to), 1e-3)) return { from: from - 1, to: to + 1 };
	const padding = (to - from) * 0.06;
	return { from: from - padding, to: to + padding };
}

/** One path per piece: the curve breaks where the function has no value, or jumps. */
function renderCurve(evaluate: (x: number) => number, points: readonly Point[], xRange: Range, yRange: Range, index: number): string {
	const height = yRange.to - yRange.from;
	// Far outside, the exact value makes no difference, but huge coordinates break the drawing.
	const clamp = (y: number) => Math.min(Math.max(y, yRange.from - 4 * height), yRange.to + 4 * height);
	const toArea = ({ x, y }: Point): Point => ({ x: scaleX(x, xRange), y: scaleY(clamp(y), yRange) });

	const pieces: Point[][] = [[]];
	const add = (point: Point) => pieces.at(-1)?.push(toArea(point));
	points.forEach((point, i) => {
		const previous = points[i - 1];
		const [hadValue, hasValue] = [previous !== undefined && !Number.isNaN(previous.y), !Number.isNaN(point.y)];
		if (previous && hadValue && !hasValue) {
			add(findEdge(evaluate, previous, point.x));
			pieces.push([]);
		} else if (previous && !hadValue && hasValue) {
			add(findEdge(evaluate, point, previous.x));
		} else if (previous && hadValue && isJump(evaluate, previous, point, height)) {
			pieces.push([]);
		}
		if (hasValue) add(point);
	});
	return pieces
		.filter((piece) => piece.length > 1)
		.map((piece) => renderPath(piece, `markdown-figure-curve markdown-plot-${index + 1}`))
		.join("");
}

/** Whether the values stay apart however close the points get. A steep curve comes together. */
function isJump(evaluate: (x: number) => number, a: Point, b: Point, height: number): boolean {
	if (Math.abs(b.y - a.y) < height / 50) return false;
	let [left, right] = [a, b];
	for (let i = 0; i < 24; i++) {
		const x = (left.x + right.x) / 2;
		const middle = { x, y: evaluate(x) };
		if (!Number.isFinite(middle.y)) return true;
		if (Math.abs(middle.y - left.y) > Math.abs(right.y - middle.y)) right = middle;
		else left = middle;
	}
	return Math.abs(right.y - left.y) > height / 100;
}

/** The last value on the way from a point to an `x` that has none, such as the start of a square root. */
function findEdge(evaluate: (x: number) => number, point: Point, x: number): Point {
	let edge = point;
	let outside = x;
	for (let i = 0; i < 24; i++) {
		const middle = (edge.x + outside) / 2;
		const y = evaluate(middle);
		if (Number.isNaN(y)) outside = middle;
		else edge = { x: middle, y };
	}
	return edge;
}

function scaleX(x: number, { from, to }: Range): number {
	return AREA.left + ((x - from) / (to - from)) * (AREA.right - AREA.left);
}

function scaleY(y: number, { from, to }: Range): number {
	return AREA.bottom - ((y - from) / (to - from)) * (AREA.bottom - AREA.top);
}

/* === Axes and legend === */

/** A grid with numbers at the left and the bottom, and stronger lines through zero. */
function renderAxes(xRange: Range, yRange: Range, isInPi: boolean): string {
	const xTicks = isInPi
		? getPiTicks(xRange)
		: getTicks(xRange, getTickStep(xRange.to - xRange.from, 9)).map((value) => ({ value, text: formatNumber(value) }));
	const yTicks = getTicks(yRange, getTickStep(yRange.to - yRange.from, 6));
	const vertical = (x: number, name: string) =>
		renderPath([{ x: scaleX(x, xRange), y: AREA.top }, { x: scaleX(x, xRange), y: AREA.bottom }], name);
	const horizontal = (y: number, name: string) =>
		renderPath([{ x: AREA.left, y: scaleY(y, yRange) }, { x: AREA.right, y: scaleY(y, yRange) }], name);

	return [
		...xTicks.map(({ value }) => vertical(value, "markdown-figure-grid")),
		...yTicks.map((value) => horizontal(value, "markdown-figure-grid")),
		xRange.from <= 0 && xRange.to >= 0 ? vertical(0, "markdown-figure-axis") : "",
		yRange.from <= 0 && yRange.to >= 0 ? horizontal(0, "markdown-figure-axis") : "",
		...xTicks.map(({ value, text }) => renderSvgText({ x: scaleX(value, xRange), y: AREA.bottom + 18 }, text)),
		...yTicks.map((value) => renderSvgText({ x: AREA.left - 8, y: scaleY(value, yRange) + 4 }, formatNumber(value), "end")),
	].join("");
}

/** For a range written with pi: multiples of it, such as π/2, instead of round numbers. */
function getPiTicks(range: Range): { value: number; text: string }[] {
	const width = (range.to - range.from) / Math.PI;
	const step = width <= 2.25 ? 1 / 4 : width <= 4.5 ? 1 / 2 : Math.max(getTickStep(width, 9), 1);
	return getTicks(range, step * Math.PI).map((value) => {
		const quarters = Math.round((value / Math.PI) * 4);
		const divisor = quarters % 4 === 0 ? 1 : quarters % 2 === 0 ? 2 : 4;
		const factor = Math.abs((quarters / 4) * divisor);
		const text = `${quarters < 0 ? "−" : ""}${factor === 1 ? "" : factor}π${divisor === 1 ? "" : `/${divisor}`}`;
		return { value, text: quarters === 0 ? "0" : text };
	});
}

/** What each line is. A single one needs no sample of its line. */
function renderLegend(functions: readonly PlotFunction[]): string {
	const items = functions.map(({ name, latex }, i) => {
		const line =
			`<svg class="markdown-plot-sample" viewBox="0 0 28 8" width="28" height="8" aria-hidden="true">` +
			`<path class="markdown-figure-curve markdown-plot-${i + 1}" d="M1 4H27"/></svg>`;
		return `<li>${functions.length > 1 ? line : ""}${latexToMathml(`${name} = ${latex}`)}</li>`;
	});
	return `<ul class="markdown-plot-legend">${items.join("")}</ul>`;
}
