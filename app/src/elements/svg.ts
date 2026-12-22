import type { Size } from "../core/diagram/text-size.ts";
import { escapeHtml } from "../core/escape.ts";

/*
 * What the drawn elements share. Their SVG has no colors: the classes set them, so figures follow
 * the theme. Labels are HTML, so they can hold any inline markdown, formulas too.
 */

export interface Point {
	x: number;
	y: number;
}

export interface Range {
	from: number;
	to: number;
}

/** The width of a figure where there is room for it, in pixels. On narrower screens it shrinks. */
export const FIGURE_WIDTH = 480;

export function renderSvg(width: number, height: number, label: string, content: string, attributes = ""): string {
	return (
		`<svg class="markdown-figure"${attributes && ` ${attributes}`} viewBox="0 0 ${round(width)} ${round(height)}" width="${round(width)}" height="${round(height)}" ` +
		`role="img" aria-label="${escapeHtml(label)}">${content}</svg>`
	);
}

/** Around a diagram, for the lines at its edges. */
const DIAGRAM_MARGIN = 6;
/** How far a diagram shrinks before it scrolls: its text must stay readable. */
const SMALLEST_SCALE = 0.7;

/** A drawing that is as large as what is in it. */
export function renderDiagram({ width, height }: Size, label: string, content: string): string {
	const full = { width: width + 2 * DIAGRAM_MARGIN, height: height + 2 * DIAGRAM_MARGIN };
	const moved = `<g transform="translate(${DIAGRAM_MARGIN} ${DIAGRAM_MARGIN})">${content}</g>`;
	return renderSvg(full.width, full.height, label, moved, `style="min-width: ${Math.round(full.width * SMALLEST_SCALE)}px"`);
}

export function round(value: number): number {
	return Math.round(value * 100) / 100;
}

export function renderPath(points: readonly Point[], className: string, isClosed = false): string {
	const path = points.map(({ x, y }, i) => `${i === 0 ? "M" : "L"}${round(x)} ${round(y)}`).join("");
	return `<path class="${className}" d="${path}${isClosed ? "Z" : ""}"/>`;
}

export function renderCircle({ x, y }: Point, radius: number, className: string): string {
	return `<circle class="${className}" cx="${round(x)}" cy="${round(y)}" r="${round(radius)}"/>`;
}

export function renderRect({ x, y }: Point, { width, height }: Size, radius: number, className: string): string {
	return (
		`<rect class="${className}" x="${round(x - width / 2)}" y="${round(y - height / 2)}" width="${round(width)}" height="${round(height)}" ` +
		`rx="${round(radius)}"/>`
	);
}

/** Plain text, such as the numbers on an axis. */
export function renderSvgText({ x, y }: Point, text: string, anchor: "start" | "middle" | "end" = "middle"): string {
	return `<text class="markdown-figure-text" x="${round(x)}" y="${round(y)}" text-anchor="${anchor}">${escapeHtml(text)}</text>`;
}

const LABEL_WIDTH = 240;
const LABEL_HEIGHT = 32;

/** HTML centered on a point. */
export function renderSvgLabel({ x, y }: Point, html: string): string {
	return (
		`<foreignObject x="${round(x - LABEL_WIDTH / 2)}" y="${round(y - LABEL_HEIGHT / 2)}" width="${LABEL_WIDTH}" height="${LABEL_HEIGHT}">` +
		`<div class="markdown-figure-label"><span>${html}</span></div></foreignObject>`
	);
}

/** HTML around a point, which wraps at the width it is given. */
export function renderTextBox({ x, y }: Point, { width, height }: Size, html: string, className = ""): string {
	return (
		`<foreignObject x="${round(x - width / 2)}" y="${round(y - height / 2)}" width="${round(width)}" height="${round(height)}">` +
		`<div class="${`markdown-figure-box ${className}`.trim()}"><div>${html}</div></div></foreignObject>`
	);
}

/** A filled arrowhead with its tip at `tip`, pointing away from `from`. */
export function renderArrowhead(from: Point, tip: Point, className: string, size = 9): string {
	const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
	const corner = (side: number): Point => ({
		x: tip.x - size * Math.cos(angle + side * 0.4),
		y: tip.y - size * Math.sin(angle + side * 0.4),
	});
	return renderPath([tip, corner(1), corner(-1)], className, true);
}

/** The distance between round values, 1, 2 or 5 times a power of ten, that gives about `count` of them. */
export function getTickStep(size: number, count: number): number {
	const rough = size / count;
	const power = 10 ** Math.floor(Math.log10(rough));
	return ([1, 2, 5].find((factor) => factor * power >= rough * 0.999) ?? 10) * power;
}

/** The multiples of `step` in a range. */
export function getTicks({ from, to }: Range, step: number): number[] {
	const first = Math.ceil(from / step - 1e-9);
	const last = Math.floor(to / step + 1e-9);
	return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

/** Without the error of calculating with fractions, and with a real minus sign. */
export function formatNumber(value: number): string {
	return String(Number(value.toPrecision(6))).replace("-", "−").replace(/^−0$/, "0");
}
