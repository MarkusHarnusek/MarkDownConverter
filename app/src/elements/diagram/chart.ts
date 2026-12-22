import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import type { Point, Range } from "../svg.ts";
import { measureLabel } from "../../core/diagram/text-size.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { escapeHtml } from "../../core/escape.ts";
import { splitArguments } from "../../core/math/expression.ts";
import { toPlainText } from "../../core/plain-text.ts";
import { SourceError, atLine } from "../../core/source-error.ts";
import { readLines, renderFramed } from "../frame.ts";
import { splitPair } from "../self-test/answers.ts";
import { FIGURE_WIDTH, formatNumber, getTickStep, getTicks, renderCircle, renderPath, renderSvg, renderSvgText, renderTextBox, round } from "../svg.ts";

/* #chart: bars, lines or a pie from rows of numbers. */

interface Row {
	/** Markdown. */
	label: string;
	/** One per series, or null where there is none. */
	values: (number | null)[];
}

interface ChartData {
	rows: Row[];
	/** Their names, as markdown. Empty when there is only one without a name. */
	series: string[];
	seriesCount: number;
	unit: string;
}

/** As many as there are plot colors in the stylesheet. */
const MAX_SERIES = 4;
const MAX_ROWS = 40;
const MAX_SLICES = 8;

const HEIGHT = 300;
const LABEL_SIZE = 13;
const LINE_HEIGHT = 17;

/**
 * `#chart[title](bar, kWh)`: a row per line, `label :: value`, with one value per series. The names of
 * several series are on a line without a label, `:: 2025, 2026`. The unit is optional.
 */
export function renderChart(block: Block, context: ConversionContext): string {
	return renderFramed("chart", block, context, () => {
		const [type = "", unit = "", ...others] = splitArguments(block.tag.options ?? "");
		const kind = type.toLowerCase() || "bar";
		if (others.length > 0) throw new SourceError("A #chart takes its type and a unit, such as #chart(bar, kWh).");
		const data = readData(block, unit);
		if (kind === "bar") return renderBars(data);
		if (kind === "line") return renderLines(data);
		if (kind === "pie") return renderPie(data);
		throw new SourceError(`"${type}" is not a type of chart. Use bar, line or pie.`);
	});
}

function readData(block: Block, unit: string): ChartData {
	const rows: Row[] = [];
	let series: string[] = [];
	for (const { text, line } of readLines(block)) {
		atLine(line, () => {
			const pair = splitPair(text);
			if (!pair?.right) throw new SourceError(`"${text}" is not a row. Rows are written as label :: value.`);
			const cells = splitArguments(pair.right);
			if (pair.left === "") {
				if (rows.length > 0) throw new SourceError("The names of the series go above the first row.");
				series = cells;
				return;
			}
			const values = cells.map((cell) => {
				if (cell === "" || cell === "-") return null;
				const value = Number(cell.replace(/%$/, "").replace("−", "-").replace(/[\s_]/g, ""));
				if (!Number.isFinite(value)) throw new SourceError(`"${cell}" is not a number.`);
				return value;
			});
			const expected = series.length || rows[0]?.values.length || values.length;
			if (values.length !== expected) throw new SourceError(`This row has ${values.length} values, but ${expected} are needed. Write - for a missing one.`);
			rows.push({ label: pair.left, values });
		});
	}
	const seriesCount = rows[0]?.values.length ?? 0;
	if (seriesCount === 0) throw new SourceError("This #chart has no rows. Write one per line, such as Flash :: 64.");
	if (rows.length > MAX_ROWS) throw new SourceError(`A #chart has up to ${MAX_ROWS} rows.`);
	if (seriesCount > MAX_SERIES) throw new SourceError(`A #chart has up to ${MAX_SERIES} series.`);
	if (seriesCount > 1 && series.length === 0) throw new SourceError("Several values per row need the names of their series above the first row, such as :: 2025, 2026.");
	return { rows, series, seriesCount, unit };
}

function getValues({ rows }: ChartData): number[] {
	const values = rows.flatMap((row) => row.values).filter((value) => value !== null);
	if (values.length === 0) throw new SourceError("This #chart has no values.");
	return values;
}

/** All numbers, for those who cannot see the chart. */
function describe(kind: string, { rows, series, unit }: ChartData): string {
	const facts = rows.map(({ label, values }) => {
		const parts = values.map((value, i) => `${series[i] ? `${toPlainText(series[i])} ` : ""}${value === null ? "none" : formatValue(value, unit)}`);
		return `${toPlainText(label)}: ${parts.join(", ")}`;
	});
	return `${kind}: ${facts.join("; ")}`;
}

function formatValue(value: number, unit: string): string {
	return `${formatNumber(value)}${unit === "%" ? "%" : unit && ` ${unit}`}`;
}

/** What the browser shows when the pointer rests on a mark. */
function renderTooltip(row: Row, series: string | undefined, value: number, unit: string): string {
	const name = [row.label, series].filter((text) => text !== undefined).map((text) => toPlainText(text));
	return `<title>${escapeHtml(`${name.join(", ")}: ${formatValue(value, unit)}`)}</title>`;
}

/** Below a chart with several series. A single one needs none. */
function renderLegend({ series }: ChartData, sample: (index: number) => string): string {
	if (series.length < 2) return "";
	const items = series.map(
		(name, i) =>
			`<li><svg class="markdown-plot-sample" viewBox="0 0 28 12" width="28" height="12" aria-hidden="true">${sample(i)}</svg>${parseEscapedInline(name)}</li>`,
	);
	return `<ul class="markdown-plot-legend">${items.join("")}</ul>`;
}

/** The values the axis covers: up to the next round number on both sides. */
function getDomain(values: readonly number[], hasZero: boolean): Range & { step: number } {
	const low = Math.min(...values, ...(hasZero ? [0] : []));
	const high = Math.max(...values, ...(hasZero ? [0] : []));
	const step = getTickStep(high - low || Math.abs(high) || 1, 5);
	const from = Math.floor(low / step + 1e-9) * step;
	const to = Math.ceil(high / step - 1e-9) * step;
	return { from, to: to > from ? to : from + step, step };
}

/** Room for the numbers of an axis. */
function getNumberWidth(ticks: readonly number[]): number {
	return Math.max(...ticks.map((tick) => measureLabel(formatNumber(tick), Infinity, LABEL_SIZE).width)) + 14;
}

/* === Bars === */

/** Upright where the labels fit below them, and otherwise lying, with the labels at the left. */
function renderBars(data: ChartData): string {
	const { rows, series, seriesCount, unit } = data;
	const domain = getDomain(getValues(data), true);
	const ticks = getTicks(domain, domain.step);

	const numberWidth = getNumberWidth(ticks);
	const slot = (FIGURE_WIDTH - numberWidth - 8) / rows.length;
	const below = rows.map(({ label }) => measureLabel(label, slot - 8, LABEL_SIZE));
	const isUpright = slot >= 14 * seriesCount + 8 && below.every(({ width, height }) => width <= slot - 4 && height <= 2 * LINE_HEIGHT);

	const beside = rows.map(({ label }) => measureLabel(label, 150, LABEL_SIZE));
	const rowHeight = Math.max(18 * seriesCount + 12, ...beside.map(({ height }) => height + 8));
	const area = isUpright
		? { left: numberWidth, top: 22, right: FIGURE_WIDTH - 8, bottom: HEIGHT - 12 - Math.max(...below.map(({ height }) => height)) }
		: { left: Math.max(...beside.map(({ width }) => width)) + 12, top: 6, right: FIGURE_WIDTH - 52, bottom: 6 + rows.length * rowHeight };
	const height = isUpright ? HEIGHT : area.bottom + 24;

	/** `along` is the position between the rows, `value` that on the axis. */
	const toPoint = (along: number, value: number): Point => {
		const share = (value - domain.from) / (domain.to - domain.from);
		return isUpright
			? { x: area.left + along, y: area.bottom - share * (area.bottom - area.top) }
			: { x: area.left + share * (area.right - area.left), y: area.top + along };
	};
	const length = isUpright ? area.right - area.left : area.bottom - area.top;
	const size = length / rows.length;
	const barWidth = Math.min((size * 0.72) / seriesCount, 44);

	const grid = ticks.map((tick) => {
		const start = toPoint(0, tick);
		const line = renderPath([start, toPoint(length, tick)], tick === 0 ? "markdown-figure-axis" : "markdown-figure-grid");
		const at = isUpright ? { x: area.left - 8, y: start.y + 4 } : { x: start.x, y: area.bottom + 18 };
		return line + renderSvgText(at, formatNumber(tick), isUpright ? "end" : "middle");
	});
	const bars = rows.flatMap((row, i) => {
		const middle = (i + 0.5) * size;
		return row.values.map((value, k) => {
			if (value === null) return "";
			const start = middle + (k - seriesCount / 2) * barWidth;
			// A gap of two pixels between neighbors.
			const shape = getBarPath(toPoint(start + 1, 0), toPoint(start + barWidth - 1, value), value, isUpright);
			const bar = `<path class="markdown-chart-fill markdown-plot-${k + 1}" d="${shape}">${renderTooltip(row, series[k], value, unit)}</path>`;
			if (seriesCount > 1) return bar;
			const end = toPoint(middle, value);
			const at = isUpright ? { x: end.x, y: end.y + (value < 0 ? 16 : -6) } : { x: end.x + (value < 0 ? -6 : 6), y: end.y + 4 };
			const anchor = isUpright ? "middle" : value < 0 ? "end" : "start";
			return bar + `<g class="markdown-chart-value">${renderSvgText(at, formatNumber(value), anchor)}</g>`;
		});
	});
	const labels = rows.map(({ label }, i) => {
		const middle = (i + 0.5) * size;
		const text = (isUpright ? below : beside)[i] ?? { width: 0, height: 0 };
		const center = isUpright ? { x: area.left + middle, y: area.bottom + 8 + text.height / 2 } : { x: area.left - 10 - text.width / 2, y: area.top + middle };
		return renderTextBox(center, text, parseEscapedInline(label), `markdown-chart-label${isUpright ? "" : " markdown-figure-box-end"}`);
	});

	return (
		renderSvg(FIGURE_WIDTH, height, describe("Bar chart", data), [...grid, ...bars, ...labels, renderUnit(unit, area, isUpright)].join("")) +
		renderLegend(data, (i) => `<rect class="markdown-chart-fill markdown-plot-${i + 1}" x="8" width="12" height="12" rx="2"/>`)
	);
}

/** From the axis to its value, with round corners only at the value. */
function getBarPath(start: Point, end: Point, value: number, isUpright: boolean): string {
	const [from, to, base, tip] = isUpright ? [start.x, end.x, start.y, end.y] : [start.y, end.y, start.x, end.x];
	const radius = Math.min(4, Math.abs(tip - base), Math.abs(to - from) / 2);
	const towardsBase = Math.sign(base - tip) || (value < 0 ? -1 : 1);
	const at = (along: number, across: number) => (isUpright ? `${round(along)} ${round(across)}` : `${round(across)} ${round(along)}`);
	const shoulder = tip + towardsBase * radius;
	return (
		`M${at(from, base)}L${at(from, shoulder)}Q${at(from, tip)} ${at(from + radius, tip)}` +
		`L${at(to - radius, tip)}Q${at(to, tip)} ${at(to, shoulder)}L${at(to, base)}Z`
	);
}

function renderUnit(unit: string, area: { left: number; right: number; top: number; bottom: number }, isUpright: boolean): string {
	if (!unit) return "";
	return isUpright ? renderSvgText({ x: area.left - 8, y: area.top - 10 }, unit, "end") : renderSvgText({ x: FIGURE_WIDTH - 4, y: area.bottom + 18 }, unit, "end");
}

/* === Lines === */

function renderLines(data: ChartData): string {
	const { rows, series, unit } = data;
	const values = getValues(data);
	const [low, high] = [Math.min(...values), Math.max(...values)];
	// Zero is shown when the values are not far from it. Otherwise it would flatten the line.
	const domain = getDomain(values, low >= 0 && low < (high - low) * 1.5);
	const ticks = getTicks(domain, domain.step);

	const numberWidth = getNumberWidth(ticks);
	const slot = (FIGURE_WIDTH - numberWidth - 16) / rows.length;
	// Labels that do not fit next to each other are left out evenly.
	const widest = Math.max(...rows.map(({ label }) => measureLabel(label, 90, LABEL_SIZE).width));
	const every = Math.max(1, Math.ceil((widest + 8) / slot));
	const sizes = rows.map(({ label }) => measureLabel(label, Math.max(90, slot * every - 8), LABEL_SIZE));
	const area = { left: numberWidth, top: 22, right: FIGURE_WIDTH - 16, bottom: HEIGHT - 12 - Math.max(...sizes.map(({ height }) => height)) };
	const toX = (i: number) => area.left + (i + 0.5) * slot;
	const toY = (value: number) => area.bottom - ((value - domain.from) / (domain.to - domain.from)) * (area.bottom - area.top);

	const grid = ticks.map(
		(tick) =>
			renderPath([{ x: area.left, y: toY(tick) }, { x: area.right, y: toY(tick) }], tick === 0 ? "markdown-figure-axis" : "markdown-figure-grid") +
			renderSvgText({ x: area.left - 8, y: toY(tick) + 4 }, formatNumber(tick), "end"),
	);
	const labels = rows.map(({ label }, i) => {
		const size = sizes[i];
		if (!size || i % every !== 0) return "";
		return renderTextBox({ x: toX(i), y: area.bottom + 8 + size.height / 2 }, size, parseEscapedInline(label), "markdown-chart-label");
	});
	const lines = rows[0]?.values.map((_, k) => {
		// A missing value interrupts the line.
		const pieces: Point[][] = [[]];
		const dots = rows.map((row, i) => {
			const value = row.values[k] ?? null;
			if (value === null) {
				pieces.push([]);
				return "";
			}
			const point = { x: toX(i), y: toY(value) };
			pieces.at(-1)?.push(point);
			return `<g>${renderTooltip(row, series[k], value, unit)}${renderCircle(point, 10, "markdown-chart-target")}${renderCircle(point, 4, `markdown-chart-dot markdown-plot-${k + 1}`)}</g>`;
		});
		const paths = pieces.filter((piece) => piece.length > 1).map((piece) => renderPath(piece, `markdown-figure-curve markdown-plot-${k + 1}`));
		return paths.join("") + dots.join("");
	});

	return (
		renderSvg(FIGURE_WIDTH, HEIGHT, describe("Line chart", data), [...grid, ...labels, ...(lines ?? []), renderUnit(unit, area, true)].join("")) +
		renderLegend(data, (i) => `<path class="markdown-figure-curve markdown-plot-${i + 1}" d="M1 6H27"/>`)
	);
}

/* === Pie === */

const PIE = { x: FIGURE_WIDTH / 2, y: 146, radius: 100 };

/** The slices are shades of one color, because each has its name next to it. */
function renderPie(data: ChartData): string {
	const { rows, seriesCount, unit } = data;
	if (seriesCount > 1) throw new SourceError("A pie has one value per row. Use #chart(bar) to compare several.");
	const values = rows.map(({ values: [value] }) => value ?? 0);
	const total = values.reduce((sum, value) => sum + value, 0);
	if (values.some((value) => value < 0) || total <= 0) throw new SourceError("The values of a pie must be larger than 0.");
	if (rows.length > MAX_SLICES) throw new SourceError(`A pie has up to ${MAX_SLICES} slices. Use #chart(bar) for more.`);

	const at = (turn: number, radius: number): Point => {
		const angle = (turn - 0.25) * 2 * Math.PI;
		return { x: PIE.x + radius * Math.cos(angle), y: PIE.y + radius * Math.sin(angle) };
	};
	let turn = 0;
	const slices = rows.map((row, i) => {
		const value = values[i] ?? 0;
		const [start, share] = [turn, value / total];
		turn += share;
		const [from, to] = [at(start, PIE.radius), at(turn, PIE.radius)];
		const shape =
			share > 0.9999
				? `M${round(PIE.x)} ${PIE.y - PIE.radius}a${PIE.radius} ${PIE.radius} 0 1 1 -0.01 0Z`
				: `M${PIE.x} ${PIE.y}L${round(from.x)} ${round(from.y)}A${PIE.radius} ${PIE.radius} 0 ${share > 0.5 ? 1 : 0} 1 ${round(to.x)} ${round(to.y)}Z`;
		const shade = Math.round(100 - (72 * i) / Math.max(rows.length - 1, 1));
		return {
			row,
			share,
			middle: start + share / 2,
			html: `<path class="markdown-chart-slice" style="--md-shade: ${shade}%" d="${shape}">${renderTooltip(row, undefined, value, unit)}</path>`,
		};
	});

	const width = PIE.x - PIE.radius - 32;
	const shown = slices.filter(({ share }) => share > 0);
	const labels = [false, true].flatMap((isLeft) => {
		const side = shown
			.filter(({ middle }) => middle > 0.5 === isLeft)
			.map((slice) => {
				const percent = `${slice.share < 0.01 ? "<1" : Math.round(slice.share * 100)}%`;
				const { height } = measureLabel(`${slice.row.label} ${percent}`, width - 4, LABEL_SIZE + 1);
				return { ...slice, percent, height: height + 4, y: at(slice.middle, PIE.radius + 14).y };
			})
			.sort((a, b) => a.y - b.y);
		spreadLabels(side);
		return side.map(({ row, middle, percent, height, y }) => {
			const sign = isLeft ? -1 : 1;
			const x = PIE.x + sign * (PIE.radius + 28);
			const line = renderPath([at(middle, PIE.radius + 3), at(middle, PIE.radius + 10), { x: x - sign * 10, y }, { x: x - sign * 4, y }], "markdown-figure-leader");
			const html = `${parseEscapedInline(row.label)} <span class="markdown-chart-share">${escapeHtml(percent)}</span>`;
			return line + renderTextBox({ x: x + (sign * width) / 2, y }, { width, height }, html, `markdown-pie-label markdown-figure-box-${isLeft ? "end" : "start"}`);
		});
	});
	return renderSvg(FIGURE_WIDTH, 2 * PIE.y, describe("Pie chart", data), slices.map(({ html }) => html).join("") + labels.join(""));
}

/**
 * Moves the labels of one side apart, from the middle of the pie outwards, so that they go around it
 * and not over it. What then leaves the figure moves back in.
 */
function spreadLabels(labels: { y: number; height: number }[]): void {
	const half = labels.findIndex(({ y }) => y >= PIE.y);
	const middle = half === -1 ? labels.length : half;
	const above = (i: number) => ((labels[i]?.height ?? 0) + (labels[i + 1]?.height ?? 0)) / 2;
	const pushDown = (first: number, top: number) => {
		for (let i = first; i < labels.length; i++) {
			const label = labels[i];
			const previous = labels[i - 1];
			if (label) label.y = Math.max(label.y, previous && i > 0 ? previous.y + above(i - 1) : top + label.height / 2);
		}
	};
	const pushUp = (first: number, bottom: number) => {
		for (let i = first; i >= 0; i--) {
			const label = labels[i];
			const next = labels[i + 1];
			if (label) label.y = Math.min(label.y, next ? next.y - above(i) : bottom - label.height / 2);
		}
	};
	pushUp(middle - 2, 2 * PIE.y);
	pushDown(middle, 0);
	pushDown(0, 0);
	pushUp(labels.length - 1, 2 * PIE.y);
}
