import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import type { Point } from "../svg.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { evaluateNumber, splitArguments } from "../../core/math/expression.ts";
import { SourceError, atLine } from "../../core/source-error.ts";
import { splitPair } from "../self-test/answers.ts";
import { readLines, renderFramed } from "../frame.ts";
import {
	formatNumber,
	getTickStep,
	getTicks,
	renderArrowhead,
	renderCircle,
	renderPath,
	renderSvg,
	renderSvgLabel,
	renderSvgText,
	round,
} from "../svg.ts";

/*
 * `#geo` … `#geoe`: a shape per line, `shape points :: label`. A point is written `A(1, 2)`, and
 * after that `A` is enough. The lines are read first, because only all of them together tell how
 * large the drawing is; then each shape draws itself in pixels.
 */

/** Turns coordinates into pixels. */
type Projection = (point: Point) => Point;

interface Shape {
	/** What must be inside the drawing. */
	extent: readonly Point[];
	/** Drawn below everything else. */
	drawArea?(project: Projection, scale: number): string;
	draw(project: Projection): string;
}

/** What a line says after the name of its shape. */
interface Arguments {
	points: Point[];
	/** The numbers behind the points, such as the radius of a circle. */
	numbers: number[];
	/** HTML, one for each part of the label that is separated by a comma. */
	labels: string[];
}

interface ShapeType {
	/** The smallest and largest number of points. */
	points: readonly [minimum: number, maximum: number];
	/** How to write it, for the message when something is missing. */
	usage: string;
	read(args: Arguments, figure: Figure): Shape;
}

const MAX_WIDTH = 412;
const MAX_HEIGHT = 300;
/** Around the drawing, for the labels. */
const PADDING = 34;
const LABEL_DISTANCE = 16;
const MAX_POINTS = 26;

const TRIANGLE_USAGE = "triangle A(0, 0) B(4, 0) C(0, 3), or triangle 3 4 5 with the lengths of its sides";

const SHAPES: ReadonlyMap<string, ShapeType> = new Map<string, ShapeType>([
	["point", { points: [1, MAX_POINTS], usage: "point A(1, 2)", read: ({ points }) => ({ extent: points, draw: () => "" }) }],
	["segment", { points: [2, 2], usage: "segment A B", read: readSegment }],
	["line", { points: [2, 2], usage: "line A B", read: readLine }],
	["vector", { points: [1, 2], usage: "vector (0, 0) (3, 2)", read: readVector }],
	["triangle", { points: [0, 3], usage: TRIANGLE_USAGE, read: readTriangle }],
	["polygon", { points: [3, MAX_POINTS], usage: "polygon A(0, 0) B(4, 0) C(4, 2) D(0, 2)", read: readPolygon }],
	["circle", { points: [1, 1], usage: "circle M(0, 0) 2", read: readCircle }],
	["angle", { points: [3, 3], usage: "angle A B C, with its corner in the middle", read: readAngle }],
]);

/** The named points of one drawing. */
class Figure {
	private readonly points = new Map<string, Point>();
	/** The center of the shape that a point is a corner of. */
	private readonly centers = new Map<Point, Point>();

	define(name: string, point: Point): Point {
		const known = this.points.get(name);
		if (known && !isSame(known, point)) throw new SourceError(`The point ${name} already has another position.`);
		if (!known) this.points.set(name, point);
		return known ?? point;
	}

	find(name: string): Point {
		const point = this.points.get(name);
		if (!point) throw new SourceError(`The point ${name} has no position yet. Write ${name}(1, 2) where it is first used.`);
		return point;
	}

	addCorners(points: readonly Point[]): void {
		for (const point of points) this.centers.set(point, getCenter(points));
	}

	/** The names of all points. That of a corner goes outside its shape; other points get a dot. */
	drawNames(project: Projection): string {
		const names = [...this.points].map(([name, point]) => {
			const position = project(point);
			const center = this.centers.get(point);
			const away = center ? getDirection(project(center), position) : { x: 0.7, y: -0.7 };
			const dot = center ? "" : renderCircle(position, 3.5, "markdown-figure-point");
			return dot + renderSvgLabel(move(position, away, LABEL_DISTANCE), parseEscapedInline(name));
		});
		return names.join("");
	}
}

/** `#geo[title](grid)` */
export function renderGeometry(block: Block, context: ConversionContext): string {
	return renderFramed("geo", block, context, () => {
		const option = block.tag.options?.toLowerCase();
		if (option && option !== "grid") throw new SourceError(`Unknown option "${option}". A drawing can have a grid: #geo(grid).`);
		const hasGrid = option === "grid";

		const figure = new Figure();
		const lines = readLines(block);
		if (lines.length === 0) throw new SourceError("This #geo has no shapes. Write one per line, such as circle M(0, 0) 2.");
		const shapes = lines.map(({ text, line }) => atLine(line, () => readShape(text, figure)));

		const extent = shapes.flatMap((shape) => shape.extent);
		const { from, to, step } = getBounds(extent, hasGrid);
		const scale = Math.min(MAX_WIDTH / (to.x - from.x), MAX_HEIGHT / (to.y - from.y));
		const project: Projection = ({ x, y }) => ({ x: PADDING + (x - from.x) * scale, y: PADDING + (to.y - y) * scale });

		const content = [
			hasGrid ? drawGrid(from, to, step, project) : "",
			...shapes.map((shape) => shape.drawArea?.(project, scale) ?? ""),
			...shapes.map((shape) => shape.draw(project)),
			figure.drawNames(project),
		];
		const label = `Drawing: ${lines.map(({ text }) => splitPair(text)?.left ?? text).join("; ")}`;
		return renderSvg((to.x - from.x) * scale + 2 * PADDING, (to.y - from.y) * scale + 2 * PADDING, label, content.join(""));
	});
}

/* === Reading a line === */

function readShape(text: string, figure: Figure): Shape {
	const pair = splitPair(text);
	const [, name = "", rest = ""] = /^(\p{L}+)\s*(.*)$/u.exec(pair?.left ?? text) ?? [];
	const type = SHAPES.get(name.toLowerCase());
	if (!type) throw new SourceError(`"${name || text}" is not a shape. The shapes are ${[...SHAPES.keys()].join(", ")}.`);

	const { points, numbers } = readPositions(rest, figure);
	const [minimum, maximum] = type.points;
	if (points.length < minimum || points.length > maximum) throw new SourceError(`Write a ${name} as ${type.usage}.`);
	const labels = pair?.right ? splitArguments(pair.right).map((label) => parseEscapedInline(label)) : [];
	return type.read({ points, numbers, labels }, figure);
}

/** `A(1, 2)`, `A`, `(1, 2)`, or a number such as `2` or `r = 2`. There can be an arrow or a comma between them. */
const POSITION_PATTERN =
	/\s*(?:->|→|,)?\s*(?:(\p{Lu}[\p{L}\d']*)?\(((?:[^()]|\([^()]*\))*)\)|(\p{Lu}[\p{L}\d']*)|(?:r\s*=\s*)?([^\s,()]+))\s*/uy;

function readPositions(text: string, figure: Figure): Pick<Arguments, "points" | "numbers"> {
	const points: Point[] = [];
	const numbers: number[] = [];
	for (let position = 0; position < text.length; ) {
		POSITION_PATTERN.lastIndex = position;
		const match = POSITION_PATTERN.exec(text);
		if (!match) throw new SourceError(`"${text.slice(position).trim()}" is not a point or a number.`);
		position = POSITION_PATTERN.lastIndex;
		const [, name, coordinates, knownName, number = ""] = match;
		if (coordinates !== undefined) {
			const [x, y, ...others] = splitArguments(coordinates.replaceAll(";", ",")).map((value) => evaluateNumber(value));
			if (x === undefined || y === undefined || others.length > 0 || !Number.isFinite(x) || !Number.isFinite(y)) {
				throw new SourceError(`(${coordinates}) is not a position, such as (1, 2).`);
			}
			points.push(name ? figure.define(name, { x, y }) : { x, y });
		} else if (knownName) {
			points.push(figure.find(knownName));
		} else {
			const value = evaluateNumber(number);
			if (value <= 0 || !Number.isFinite(value)) throw new SourceError(`A length must be larger than 0, not ${number}.`);
			numbers.push(value);
		}
	}
	return { points, numbers };
}

/* === The shapes === */

function readSegment({ points, labels }: Arguments): Shape {
	const [a, b] = getEnds(points);
	return {
		extent: [a, b],
		draw: (project) => renderPath([project(a), project(b)], "markdown-figure-line") + drawSideLabel(project(a), project(b), labels[0]),
	};
}

/** Goes on a little beyond both points. */
function readLine({ points, labels }: Arguments): Shape {
	const [a, b] = getEnds(points);
	const extend = (from: Point, to: Point): Point => ({ x: to.x + (to.x - from.x) / 4, y: to.y + (to.y - from.y) / 4 });
	return readSegment({ points: [extend(b, a), extend(a, b)], numbers: [], labels });
}

/** From one point to another. A single point is the tip, and the vector starts at the origin. */
function readVector({ points, labels }: Arguments): Shape {
	const [a, b] = getEnds(points.length === 1 ? [{ x: 0, y: 0 }, ...points] : points);
	return {
		extent: [a, b],
		draw: (project) => {
			const [start, tip] = [project(a), project(b)];
			// The line stops inside the arrowhead, so that its tip stays sharp.
			const end = move(tip, getDirection(tip, start), 6);
			return (
				renderPath([start, end], "markdown-figure-vector") +
				renderArrowhead(start, tip, "markdown-figure-vector-tip", 12) +
				drawSideLabel(start, tip, labels[0])
			);
		},
	};
}

/** Its labels are those of the sides opposite the first, second and third corner: a, b and c. */
function readTriangle({ points, numbers, labels }: Arguments, figure: Figure): Shape {
	let corners = points;
	const [a = 0, b = 0, c = 0] = numbers;
	if (points.length === 0 && numbers.length === 3) {
		if (a >= b + c || b >= a + c || c >= a + b) throw new SourceError(`No triangle has the sides ${numbers.map(formatNumber).join(", ")}.`);
		const x = (b * b + c * c - a * a) / (2 * c);
		corners = [
			figure.define("A", { x: 0, y: 0 }),
			figure.define("B", { x: c, y: 0 }),
			figure.define("C", { x, y: Math.sqrt(b * b - x * x) }),
		];
	} else if (points.length !== 3 || numbers.length > 0) {
		throw new SourceError(`Write a triangle as ${TRIANGLE_USAGE}.`);
	}
	const [sideA = "", sideB = "", sideC = ""] = labels;
	return readPolygon({ points: corners, numbers: [], labels: [sideC, sideA, sideB] }, figure);
}

/** Its labels are those of the sides, starting with the one between the first two corners. */
function readPolygon({ points, labels }: Arguments, figure: Figure): Shape {
	figure.addCorners(points);
	return {
		extent: points,
		drawArea: (project) => renderPath(points.map(project), "markdown-figure-area", true),
		draw: (project) => {
			const corners = points.map(project);
			const sides = corners.map((corner, i) => drawSideLabel(corner, corners[(i + 1) % corners.length] ?? corner, labels[i], getCenter(corners)));
			return renderPath(corners, "markdown-figure-line", true) + sides.join("");
		},
	};
}

/** With a label, its radius is drawn too. */
function readCircle({ points: [center = { x: 0, y: 0 }], numbers, labels: [label] }: Arguments): Shape {
	const [radius] = numbers;
	if (radius === undefined || numbers.length > 1) throw new SourceError("A circle needs its center and its radius, such as circle M(0, 0) 2.");
	const edge = { x: center.x + radius * Math.cos(Math.PI / 6), y: center.y - radius * Math.sin(Math.PI / 6) };
	return {
		extent: [
			{ x: center.x - radius, y: center.y - radius },
			{ x: center.x + radius, y: center.y + radius },
		],
		drawArea: (project, scale) => renderCircle(project(center), radius * scale, "markdown-figure-area markdown-figure-line"),
		draw: (project) =>
			label ? renderPath([project(center), project(edge)], "markdown-figure-line") + drawSideLabel(project(center), project(edge), label) : "",
	};
}

/** An arc, or a square for a right angle. Without a label, it shows how large the angle is. */
function readAngle({ points, labels }: Arguments): Shape {
	const [a, corner, b] = points;
	if (!a || !corner || !b || isSame(a, corner) || isSame(b, corner)) throw new SourceError("The points of an angle must be apart.");
	const degrees = getAngle(a, corner, b);
	const isRight = Math.abs(degrees - 90) < 1e-6;
	const label = labels[0] ?? (isRight ? "" : `${formatNumber(Math.round(degrees * 10) / 10)}°`);

	return {
		extent: points,
		draw: (project) => {
			const [start, vertex, end] = [project(a), project(corner), project(b)];
			const [toStart, toEnd] = [getDirection(vertex, start), getDirection(vertex, end)];
			const shortest = Math.min(getDistance(vertex, start), getDistance(vertex, end));
			if (isRight) {
				const size = Math.min(14, shortest / 3);
				const [first, second] = [move(vertex, toStart, size), move(vertex, toEnd, size)];
				const mark = renderPath([first, move(first, toEnd, size), second], "markdown-figure-angle");
				return mark + (label && renderSvgLabel(move(move(vertex, toStart, size + 12), toEnd, size + 12), label));
			}

			// A narrow angle has room for its label only further out.
			const radius = Math.min(degrees < 40 ? 44 : 30, shortest * 0.6);
			const [from, to] = [move(vertex, toStart, radius), move(vertex, toEnd, radius)];
			const sweep = toStart.x * toEnd.y - toStart.y * toEnd.x > 0 ? 1 : 0;
			const arc =
				`<path class="markdown-figure-angle" d="M${round(from.x)} ${round(from.y)}` +
				`A${round(radius)} ${round(radius)} 0 0 ${sweep} ${round(to.x)} ${round(to.y)}"/>`;
			// The two directions of a straight angle cancel out: its label goes above.
			const middle = degrees > 179.9 ? { x: 0, y: -1 } : getDirection({ x: 0, y: 0 }, { x: toStart.x + toEnd.x, y: toStart.y + toEnd.y });
			return arc + renderSvgLabel(move(vertex, middle, radius + (degrees < 40 ? 24 : 18)), label);
		},
	};
}

function getEnds([a, b]: readonly Point[]): [Point, Point] {
	if (!a || !b || isSame(a, b)) throw new SourceError("The two points must be apart.");
	return [a, b];
}

/** Next to the middle of a line: away from the center of its shape, or above it. */
function drawSideLabel(a: Point, b: Point, label: string | undefined, center: Point | null = null): string {
	if (!label) return "";
	const middle = getCenter([a, b]);
	const along = getDirection(a, b);
	const normal = { x: along.y, y: -along.x };
	const isOutside = center
		? (middle.x - center.x) * normal.x + (middle.y - center.y) * normal.y > 0
		: normal.y < 0 || (normal.y === 0 && normal.x > 0);
	// Beside a steep line, a longer label must be further away. Its width is estimated from its text.
	const halfWidth = label.replace(/<[^>]*>/g, "").length * 4;
	const distance = LABEL_DISTANCE + Math.max(halfWidth - 6, 0) * Math.abs(normal.x);
	return renderSvgLabel(move(middle, normal, isOutside ? distance : -distance), label);
}

/* === The drawing as a whole === */

/** The corners of the drawing. With a grid, they are on its lines, `step` apart, and the origin is inside. */
function getBounds(extent: readonly Point[], hasGrid: boolean): { from: Point; to: Point; step: number } {
	const points = hasGrid ? [...extent, { x: 0, y: 0 }] : extent;
	const xs = points.map(({ x }) => x);
	const ys = points.map(({ y }) => y);
	const from = { x: Math.min(...xs), y: Math.min(...ys) };
	const to = { x: Math.max(...xs), y: Math.max(...ys) };
	const size = Math.max(to.x - from.x, to.y - from.y) || 1;
	const step = getTickStep(size, 7);
	for (const axis of ["x", "y"] as const) {
		// A single point, or a flat line, still needs some room.
		const missing = Math.max(size / 4 - (to[axis] - from[axis]), 0);
		from[axis] -= missing / 2;
		to[axis] += missing / 2;
		if (hasGrid) {
			from[axis] = (Math.ceil(from[axis] / step) - 1) * step;
			to[axis] = (Math.floor(to[axis] / step) + 1) * step;
		}
	}
	return { from, to, step };
}

function drawGrid(from: Point, to: Point, step: number, project: Projection): string {
	const origin = project({ x: 0, y: 0 });
	const xs = getTicks({ from: from.x, to: to.x }, step);
	const ys = getTicks({ from: from.y, to: to.y }, step);
	const vertical = (x: number, name: string) => renderPath([project({ x, y: from.y }), project({ x, y: to.y })], name);
	const horizontal = (y: number, name: string) => renderPath([project({ x: from.x, y }), project({ x: to.x, y })], name);
	return [
		...xs.map((x) => vertical(x, "markdown-figure-grid")),
		...ys.map((y) => horizontal(y, "markdown-figure-grid")),
		vertical(0, "markdown-figure-axis"),
		horizontal(0, "markdown-figure-axis"),
		...xs.map((x) => (x === 0 ? "" : renderSvgText({ x: project({ x, y: 0 }).x, y: origin.y + 17 }, formatNumber(x)))),
		...ys.map((y) => (y === 0 ? "" : renderSvgText({ x: origin.x - 7, y: project({ x: 0, y }).y + 4 }, formatNumber(y), "end"))),
	].join("");
}

/* === Points and directions === */

function isSame(a: Point, b: Point): boolean {
	return a.x === b.x && a.y === b.y;
}

function getDistance(a: Point, b: Point): number {
	return Math.hypot(b.x - a.x, b.y - a.y);
}

/** One unit long. */
function getDirection(from: Point, to: Point): Point {
	const distance = getDistance(from, to) || 1;
	return { x: (to.x - from.x) / distance, y: (to.y - from.y) / distance };
}

function move(point: Point, direction: Point, distance: number): Point {
	return { x: point.x + direction.x * distance, y: point.y + direction.y * distance };
}

function getCenter(points: readonly Point[]): Point {
	const sum = points.reduce((total, { x, y }) => ({ x: total.x + x, y: total.y + y }), { x: 0, y: 0 });
	return { x: sum.x / points.length, y: sum.y / points.length };
}

/** At `corner`, in degrees, up to 180. */
function getAngle(a: Point, corner: Point, b: Point): number {
	const [first, second] = [getDirection(corner, a), getDirection(corner, b)];
	const cosine = first.x * second.x + first.y * second.y;
	return (Math.acos(Math.min(Math.max(cosine, -1), 1)) * 180) / Math.PI;
}
