import type { Direction, LayoutNode, LayoutOptions } from "../../core/diagram/layout.ts";
import type { Size } from "../../core/diagram/text-size.ts";
import type { Point } from "../svg.ts";
import { layoutGraph } from "../../core/diagram/layout.ts";
import { measureLabel, measureText } from "../../core/diagram/text-size.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { SourceError } from "../../core/source-error.ts";
import { renderArrowhead, renderDiagram, renderPath, renderTextBox, round } from "../svg.ts";

/* Draws the diagrams that connect boxes: #flow, #state, #er and #class. */

/** What an edge ends with. The last three are those of class diagrams. */
export type Mark = "arrow" | "open-arrow" | "triangle" | "diamond" | "filled-diamond";

export interface GraphNode extends Size {
	draw(center: Point): string;
	/** How far its outline is inside the top of its box, at a distance from its middle. */
	getInset?(offset: number): number;
}

export interface GraphEdge {
	from: number;
	to: number;
	/** Markdown, or "". */
	label: string;
	startMark?: Mark | undefined;
	endMark?: Mark | undefined;
	/** Plain text next to its ends, such as `1` and `n`. */
	startText?: string | undefined;
	endText?: string | undefined;
	isDashed?: boolean | undefined;
}

const MAX_NODES = 60;
const MAX_EDGES = 120;
const MAX_LABEL_WIDTH = 130;
const LABEL_SIZE = 14;
const MARK_LENGTHS: Readonly<Record<Mark, number>> = { arrow: 7, "open-arrow": 0, triangle: 14, diamond: 18, "filled-diamond": 18 };
/** How far an edge from a node to itself reaches out. */
const LOOP_SIZE = 30;

export const GRAPH_GAPS = { nodeGap: 36, layerGap: 48 };

export function renderGraph(nodes: readonly GraphNode[], edges: readonly GraphEdge[], options: LayoutOptions, description: string): string {
	if (nodes.length > MAX_NODES || edges.length > MAX_EDGES) {
		throw new SourceError(`A diagram has up to ${MAX_NODES} nodes and ${MAX_EDGES} connections. Split it into several.`);
	}
	const isDown = options.direction === "down";
	const loops = nodes.map((_, i) => readLoop(edges, i));
	// The room for a loop is on both sides, so that the node stays in the middle of it.
	const sizes = nodes.map(({ width, height }, i): LayoutNode => {
		const loop = loops[i];
		if (!loop) return { width, height };
		const drawn = { width, height };
		return isDown
			? { drawn, width: width + 2 * (LOOP_SIZE + loop.size.width + 8), height: Math.max(height, loop.size.height) }
			: { drawn, width: Math.max(width, loop.size.width), height: height + 2 * (LOOP_SIZE + loop.size.height + 4) };
	});

	const connections = edges.filter(({ from, to }) => from !== to);
	const labelSizes = connections.map(({ label }) => getLabelSize(label));
	const layout = layoutGraph(
		sizes,
		connections.map(({ from, to }, i) => ({ from, to, label: labelSizes[i] ?? null })),
		options,
	);

	const lines: string[] = [];
	const labels: string[] = [];
	connections.forEach((edge, i) => {
		const path = layout.edges[i];
		if (!path) return;
		const points = trimEnds(path.points, edge, nodes, sizes, layout.nodes, isDown);
		const className = `markdown-figure-edge${edge.isDashed ? " markdown-figure-dashed" : ""}`;
		const [start, end] = [points[0], points.at(-1)];
		if (!start || !end) return;
		const [toStart, toEnd] = [getOutwards(points, isDown), getOutwards([...points].reverse(), isDown)];
		const drawn = [...points];
		drawn[0] = move(start, toStart, -(edge.startMark ? MARK_LENGTHS[edge.startMark] : 0));
		drawn[drawn.length - 1] = move(end, toEnd, -(edge.endMark ? MARK_LENGTHS[edge.endMark] : 0));
		lines.push(`<path class="${className}" d="${getCurve(drawn, isDown)}"/>`);
		if (edge.startMark) lines.push(renderMark(edge.startMark, start, toStart));
		if (edge.endMark) lines.push(renderMark(edge.endMark, end, toEnd));
		labels.push(renderEndText(edge.startText, start, getTextSide(start, end, layout.nodes[edge.from], isDown), toStart, edge.startMark),
			renderEndText(edge.endText, end, getTextSide(end, start, layout.nodes[edge.to], isDown), toEnd, edge.endMark),
		);
		const size = labelSizes[i];
		if (path.label && size) labels.push(renderEdgeLabel(edge.label, path.label, size));
	});

	const boxes = nodes.map((node, i) => {
		const center = layout.nodes[i] ?? { x: 0, y: 0 };
		const loop = loops[i];
		return (loop ? renderLoop(node, center, loop, isDown) : "") + node.draw(center);
	});
	return renderDiagram(layout, description, [...lines, ...boxes, ...labels].join(""));
}

function getLabelSize(label: string): Size | null {
	if (label === "") return null;
	const { width, height } = measureLabel(label, MAX_LABEL_WIDTH, LABEL_SIZE);
	return { width: width + 12, height: height + 6 };
}

/** The page color behind it interrupts the line. */
function renderEdgeLabel(label: string, center: Point, size: Size): string {
	return renderTextBox(center, size, parseEscapedInline(label), "markdown-figure-edge-label");
}

/* === Lines === */

/** Lets the ends of an edge touch the outline of its nodes, where that is inside their box. */
function trimEnds(points: readonly Point[], { from, to }: GraphEdge, nodes: readonly GraphNode[], sizes: readonly Size[], centers: readonly Point[], isDown: boolean): Point[] {
	const trimmed = [...points];
	const trim = (position: number, node: number): void => {
		const point = trimmed[position];
		const center = centers[node];
		const own = nodes[node];
		const size = sizes[node];
		if (!point || !center || !own || !size) return;
		// The box in the layout can be larger, for a loop.
		const extra = isDown ? (size.height - own.height) / 2 : (size.width - own.width) / 2;
		const inset = extra + (own.getInset?.(isDown ? point.x - center.x : point.y - center.y) ?? 0);
		const side = isDown ? Math.sign(center.y - point.y) : Math.sign(center.x - point.x);
		trimmed[position] = isDown ? { x: point.x, y: point.y + side * inset } : { x: point.x + side * inset, y: point.y };
	};
	trim(0, from);
	trim(trimmed.length - 1, to);
	return trimmed;
}

/** Straight through each layer, and curved between them. */
export function getCurve(points: readonly Point[], isDown: boolean): string {
	return points
		.map((point, i) => {
			const previous = points[i - 1];
			const end = `${round(point.x)} ${round(point.y)}`;
			if (!previous) return `M${end}`;
			if (isDown ? previous.x === point.x : previous.y === point.y) return `L${end}`;
			const [x, y] = [round((previous.x + point.x) / 2), round((previous.y + point.y) / 2)];
			return isDown ? `C${round(previous.x)} ${y} ${round(point.x)} ${y} ${end}` : `C${x} ${round(previous.y)} ${x} ${round(point.y)} ${end}`;
		})
		.join("");
}

/** The direction in which the first of the points leaves the line, along the layers. */
function getOutwards([first, second]: readonly Point[], isDown: boolean): Point {
	if (!first || !second) return { x: 0, y: 1 };
	return isDown ? { x: 0, y: Math.sign(first.y - second.y) || 1 } : { x: Math.sign(first.x - second.x) || 1, y: 0 };
}

function move({ x, y }: Point, direction: Point, distance: number): Point {
	return { x: x + direction.x * distance, y: y + direction.y * distance };
}

function renderMark(mark: Mark, tip: Point, direction: Point): string {
	const side = { x: -direction.y, y: direction.x };
	const at = (back: number, across: number) => move(move(tip, direction, -back), side, across);
	switch (mark) {
		case "arrow":
			return renderArrowhead(move(tip, direction, -1), tip, "markdown-figure-edge-tip", 10);
		case "open-arrow":
			return renderPath([at(10, 5), tip, at(10, -5)], "markdown-figure-edge");
		case "triangle":
			return renderPath([tip, at(14, 8), at(14, -8)], "markdown-figure-mark", true);
		case "diamond":
		case "filled-diamond":
			return renderPath([tip, at(9, 6), at(18, 0), at(9, -6)], `markdown-figure-mark${mark === "diamond" ? "" : " markdown-figure-mark-filled"}`, true);
	}
}

/** Where the text at the end of an edge has room: away from the other edges, or on the side that the edge does not turn to. */
function getTextSide(end: Point, otherEnd: Point, center: Point | undefined, isDown: boolean): 1 | -1 {
	const pick = ({ x, y }: Point) => (isDown ? x : y);
	const offset = pick(end) - pick(center ?? end);
	if (Math.abs(offset) > 1) return offset < 0 ? -1 : 1;
	const turn = pick(otherEnd) - pick(end);
	return turn > 1 || (turn > -1 && !isDown) ? -1 : 1;
}

function renderEndText(text: string | undefined, end: Point, side: 1 | -1, outwards: Point, mark: Mark | undefined): string {
	if (!text) return "";
	const size = { width: measureText(text, LABEL_SIZE) + 6, height: 18 };
	const back = move(end, outwards, -(mark ? MARK_LENGTHS[mark] / 2 : 0));
	const center =
		outwards.x === 0
			? { x: back.x + side * (size.width / 2 + 7), y: back.y - outwards.y * 12 }
			: { x: back.x - outwards.x * (size.width / 2 + 5), y: back.y + side * 12 };
	return renderTextBox(center, size, parseEscapedInline(text), "markdown-figure-end-text");
}

/* === Edges from a node to itself === */

interface Loop {
	label: string;
	size: Size;
	edge: GraphEdge;
}

/** Several of them become one, with all their labels. */
function readLoop(edges: readonly GraphEdge[], node: number): Loop | null {
	const own = edges.filter(({ from, to }) => from === node && to === node);
	const [edge] = own;
	if (!edge) return null;
	const label = own
		.map((loop) => loop.label)
		.filter((text) => text !== "")
		.join(", ");
	return { label, size: getLabelSize(label) ?? { width: 0, height: 0 }, edge };
}

/** On the side where no other edges are. */
function renderLoop({ width, height, getInset }: GraphNode, { x, y }: Point, { label, size, edge }: Loop, isDown: boolean): string {
	const reach = LOOP_SIZE * 1.3;
	// A decision is as much inside its box at the side as it is at the top, in proportion.
	const inset = isDown ? ((getInset?.((9 / height) * width) ?? 0) / height) * width : (getInset?.(9) ?? 0);
	const [start, end, first, second, center, outwards] = isDown
		? [
				{ x: x + width / 2 - inset, y: y - 9 },
				{ x: x + width / 2 - inset, y: y + 9 },
				{ x: x + width / 2 + reach, y: y - 24 },
				{ x: x + width / 2 + reach, y: y + 24 },
				{ x: x + width / 2 + LOOP_SIZE + size.width / 2 + 4, y },
				{ x: -1, y: 0 },
			]
		: [
				{ x: x - 9, y: y + height / 2 - inset },
				{ x: x + 9, y: y + height / 2 - inset },
				{ x: x - 24, y: y + height / 2 + reach },
				{ x: x + 24, y: y + height / 2 + reach },
				{ x, y: y + height / 2 + LOOP_SIZE + size.height / 2 + 2 },
				{ x: 0, y: -1 },
			];
	const tip = move(end, outwards, -6);
	const at = (point: Point) => `${round(point.x)} ${round(point.y)}`;
	return (
		`<path class="markdown-figure-edge${edge.isDashed ? " markdown-figure-dashed" : ""}" d="M${at(start)}C${at(first)} ${at(second)} ${at(tip)}"/>` +
		renderMark(edge.endMark ?? "arrow", end, outwards) +
		(label && renderEdgeLabel(label, center, size))
	);
}

/** `(right)` or `(down)`, which the diagrams that connect boxes all take. */
export function readDirection(options: string | null, name: string): Direction {
	const direction = options?.trim().toLowerCase() || "down";
	if (direction !== "down" && direction !== "right") throw new SourceError(`"${direction}" is not a direction. Use #${name}(down) or #${name}(right).`);
	return direction;
}
