import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import type { Size } from "../../core/diagram/text-size.ts";
import type { Point } from "../svg.ts";
import { measureLabel, measureText } from "../../core/diagram/text-size.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { toPlainText } from "../../core/plain-text.ts";
import { SourceError, atLine } from "../../core/source-error.ts";
import { readLines, renderFramed } from "../frame.ts";
import { splitPair } from "../self-test/answers.ts";
import { renderArrowhead, renderCircle, renderDiagram, renderRect, renderTextBox, round } from "../svg.ts";

/* The diagrams made of circles: #cycle and #venn. */

function atAngle(center: Point, radius: number, angle: number): Point {
	return { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) };
}

/* === #cycle === */

const MAX_STEPS = 10;
/** Between a box and the arrows. */
const ARROW_GAP = 7;

/** `#cycle[title]`: a step per line, clockwise from the top. After the last comes the first. */
export function renderCycle(block: Block, context: ConversionContext): string {
	return renderFramed("cycle", block, context, () => {
		const steps = readLines(block).map(({ text }) => text.replace(/^(?:\d+\.|[-*+])\s+/, ""));
		if (steps.length < 2 || steps.length > MAX_STEPS) throw new SourceError(`A #cycle has 2 to ${MAX_STEPS} steps, one per line.`);

		const boxes = steps.map((text) => {
			const label = measureLabel(text, 130);
			return { text, label, width: Math.max(label.width + 28, 60), height: label.height + 20 };
		});
		// Wide enough that neighbors do not touch, with room for an arrow.
		const turn = (2 * Math.PI) / boxes.length;
		const chords = boxes.map((box, i) => {
			const next = boxes[(i + 1) % boxes.length] ?? box;
			return (Math.hypot(box.width, box.height) + Math.hypot(next.width, next.height)) / 2 + 34;
		});
		const radius = Math.max(80, Math.max(...chords) / (2 * Math.sin(turn / 2)));

		const angles = boxes.map((_, i) => i * turn - Math.PI / 2);
		const centers = angles.map((angle) => atAngle({ x: 0, y: 0 }, radius, angle));
		const left = Math.min(...boxes.map(({ width }, i) => (centers[i]?.x ?? 0) - width / 2), -radius);
		const right = Math.max(...boxes.map(({ width }, i) => (centers[i]?.x ?? 0) + width / 2), radius);
		const top = Math.min(...boxes.map(({ height }, i) => (centers[i]?.y ?? 0) - height / 2));
		const bottom = Math.max(...boxes.map(({ height }, i) => (centers[i]?.y ?? 0) + height / 2));
		const middle = { x: -left, y: -top };

		const content = boxes.map((box, i) => {
			const next = (i + 1) % boxes.length;
			const center = move(centers[i], middle);
			const start = findExit(middle, radius, angles[i] ?? 0, 1, center, box);
			const end = findExit(middle, radius, (angles[i] ?? 0) + turn, -1, move(centers[next], middle), boxes[next] ?? box);
			const lineEnd = end - 6 / radius;
			const [from, to] = [atAngle(middle, radius, start), atAngle(middle, radius, lineEnd)];
			const arc = `<path class="markdown-figure-edge" d="M${round(from.x)} ${round(from.y)}A${round(radius)} ${round(radius)} 0 ${lineEnd - start > Math.PI ? 1 : 0} 1 ${round(to.x)} ${round(to.y)}"/>`;
			const tip = renderArrowhead(atAngle(middle, radius, end - 10 / radius), atAngle(middle, radius, end), "markdown-figure-edge-tip", 10);
			return arc + tip + renderRect(center, box, 6, "markdown-figure-node") + renderTextBox(center, box.label, parseEscapedInline(box.text));
		});
		const names = steps.map((step) => toPlainText(step));
		return renderDiagram({ width: right - left, height: bottom - top }, `Cycle: ${[...names, names[0]].join(", then ")}`, content.join(""));
	});
}

function move(point: Point | undefined, by: Point): Point {
	return { x: (point?.x ?? 0) + by.x, y: (point?.y ?? 0) + by.y };
}

/** Follows the circle from the middle of a box until it is outside, and returns the angle there. */
function findExit(middle: Point, radius: number, angle: number, direction: 1 | -1, center: Point, { width, height }: Size): number {
	const step = 1 / radius;
	let current = angle;
	for (let i = 0; i < radius * Math.PI; i++) {
		const point = atAngle(middle, radius, current);
		if (Math.abs(point.x - center.x) > width / 2 + ARROW_GAP || Math.abs(point.y - center.y) > height / 2 + ARROW_GAP) break;
		current += direction * step;
	}
	return current;
}

/* === #venn === */

interface VennShape extends Size {
	radius: number;
	centers: Point[];
	names: Point[];
	/** Where the text of each area goes, and how wide it can be, by the sets that overlap there. */
	areas: ReadonlyMap<string, { at: Point; width: number }>;
}

const TWO_SETS: VennShape = {
	width: 356,
	height: 236,
	radius: 104,
	centers: [{ x: 110, y: 128 }, { x: 246, y: 128 }],
	names: [{ x: 110, y: 12 }, { x: 246, y: 12 }],
	areas: new Map([
		["0", { at: { x: 76, y: 128 }, width: 106 }],
		["1", { at: { x: 280, y: 128 }, width: 106 }],
		["0,1", { at: { x: 178, y: 128 }, width: 62 }],
	]),
};

const THREE_SETS: VennShape = {
	width: 356,
	height: 350,
	radius: 104,
	centers: [{ x: 178, y: 128 }, { x: 118, y: 224 }, { x: 238, y: 224 }],
	names: [{ x: 178, y: 12 }, { x: 88, y: 340 }, { x: 268, y: 340 }],
	areas: new Map([
		["0", { at: { x: 178, y: 78 }, width: 110 }],
		["1", { at: { x: 72, y: 254 }, width: 86 }],
		["2", { at: { x: 284, y: 254 }, width: 86 }],
		["0,1", { at: { x: 110, y: 164 }, width: 54 }],
		["0,2", { at: { x: 246, y: 164 }, width: 54 }],
		["1,2", { at: { x: 178, y: 274 }, width: 60 }],
		["0,1,2", { at: { x: 178, y: 190 }, width: 74 }],
	]),
};

const AREA_TEXT_SIZE = 13;

/** `#venn[title]`: two or three sets, `Name :: what is only in it`, and what they share, `Name & Name :: text`. */
export function renderVenn(block: Block, context: ConversionContext): string {
	return renderFramed("venn", block, context, () => {
		const lines = readLines(block).map(({ text, line }) => {
			const pair = splitPair(text);
			const names = (pair?.left ?? text).split(/\s+&\s+/).map((name) => name.trim());
			return { names, text: pair?.right ?? "", line };
		});
		// A set can also appear only in what it shares.
		const sets = [...new Set([...lines.filter(({ names }) => names.length === 1), ...lines].flatMap(({ names }) => names))];
		if (sets.length < 2 || sets.length > 3) throw new SourceError("A #venn has two or three sets, one per line, such as C :: pointers.");

		const shape = sets.length === 2 ? TWO_SETS : THREE_SETS;
		const used = new Set<string>();
		const texts = lines.map(({ names, text, line }) =>
			atLine(line, () => {
				const key = [...new Set(names.map((name) => sets.indexOf(name)))].sort().join(",");
				const area = shape.areas.get(key);
				if (!area) throw new SourceError(`${names.join(" & ")} is not an area of this diagram.`);
				if (used.has(key)) throw new SourceError(`${names.join(" & ")} is there twice. Write everything on one line.`);
				used.add(key);
				if (text === "") return "";
				const size = { width: area.width, height: measureLabel(text, area.width, AREA_TEXT_SIZE).height };
				return renderTextBox(area.at, size, parseEscapedInline(text), "markdown-venn-text");
			}),
		);

		const circles = shape.centers.map((center, i) => renderCircle(center, shape.radius, `markdown-venn-set markdown-plot-${i + 1}`));
		const names = shape.names.map((at, i) => {
			const name = sets[i] ?? "";
			return renderTextBox(at, { width: Math.min(measureText(name) * 1.1 + 8, 176), height: 22 }, parseEscapedInline(name), "markdown-venn-name");
		});
		const facts = lines.map(({ names: group, text }) => {
			const plain = group.map((name) => toPlainText(name)).join(" and ");
			const prefix = group.length === 1 ? "only" : group.length === 2 ? "both" : "all of";
			return text ? `${prefix} ${plain}: ${toPlainText(text)}` : plain;
		});
		return renderDiagram(shape, `Venn diagram: ${facts.join("; ")}`, [...circles, ...texts, ...names].join(""));
	});
}
