import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import type { Size } from "../../core/diagram/text-size.ts";
import { measureLabel } from "../../core/diagram/text-size.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { toPlainText } from "../../core/plain-text.ts";
import { SourceError, atLine } from "../../core/source-error.ts";
import { readLines, renderFramed } from "../frame.ts";
import { renderArrowhead, renderDiagram, renderPath, renderRect, renderTextBox } from "../svg.ts";
import { splitLabel } from "./flow.ts";

/** A message, or a note over one or more participants. */
interface Step {
	kind: "message" | "note";
	from: number;
	to: number;
	/** Markdown. */
	label: string;
	size: Size;
	isDashed: boolean;
}

const MAX_PARTICIPANTS = 10;
const MAX_STEPS = 80;
const MAX_LABEL_WIDTH = 200;
const LABEL_SIZE = 14;
const GAP = 28;
/** How far a message to oneself reaches out, and how tall it is. */
const LOOP = { width: 34, height: 22 };

const NOTE_PATTERN = /^note\s+(.+?)(?:\s*,\s*(.+))?$/i;
const MESSAGE_PATTERN = /^(.+?)\s*(-->|->|<--|<-)\s*(.+)$/;

/**
 * `#seq[title]`: from top to bottom, `Client -> Server : request`, `Server --> Client : answer` with
 * a dashed line, or `note Client, Server : text`. A line with only a name sets its place in the order.
 */
export function renderSequence(block: Block, context: ConversionContext): string {
	return renderFramed("seq", block, context, () => {
		const names: string[] = [];
		const find = (name: string): number => {
			const index = names.indexOf(name);
			return index === -1 ? names.push(name) - 1 : index;
		};
		const steps: Step[] = [];
		for (const { text, line } of readLines(block)) atLine(line, () => readStep(text, find, steps));
		if (names.length === 0) throw new SourceError("This #seq is empty. Write a message per line, such as Client -> Server : request.");
		if (names.length > MAX_PARTICIPANTS || steps.length > MAX_STEPS) {
			throw new SourceError(`A #seq has up to ${MAX_PARTICIPANTS} participants and ${MAX_STEPS} messages.`);
		}

		const heads = names.map((name) => {
			const label = measureLabel(name, 130);
			return { label, width: Math.max(label.width + 28, 70), height: label.height + 18 };
		});
		const { positions, width } = placeParticipants(heads, steps);
		const top = Math.max(...heads.map(({ height }) => height));

		const content: string[] = [];
		let y = top + 10;
		for (const step of steps) {
			const drawn = drawStep(step, positions, y);
			content.push(drawn.html);
			y = drawn.bottom;
		}
		const height = y + 14;
		const lifelines = positions.map((x) => renderPath([{ x, y: top }, { x, y: height }], "markdown-figure-lifeline"));
		const boxes = heads.map(({ label, ...size }, i) => {
			const center = { x: positions[i] ?? 0, y: top - size.height / 2 };
			return renderRect(center, size, 6, "markdown-figure-node") + renderTextBox(center, label, parseEscapedInline(names[i] ?? ""));
		});

		const facts = steps.map(({ kind, from, to, label }) => {
			const [first, second] = [toPlainText(names[from] ?? ""), toPlainText(names[to] ?? "")];
			if (kind === "note") return `note at ${from === to ? first : `${first} and ${second}`}: ${toPlainText(label)}`;
			return `${first} to ${second}${label && `: ${toPlainText(label)}`}`;
		});
		const description = `Sequence diagram: ${(facts.length > 0 ? facts : names).join("; ")}`;
		return renderDiagram({ width, height }, description, [...lifelines, ...content, ...boxes].join(""));
	});
}

function readStep(text: string, find: (name: string) => number, steps: Step[]): void {
	const [path, label] = splitLabel(text);
	const note = NOTE_PATTERN.exec(path);
	if (note && label) {
		const [first, second] = [find(note[1] ?? ""), find(note[2] ?? note[1] ?? "")];
		steps.push({ kind: "note", from: Math.min(first, second), to: Math.max(first, second), label, size: measureNote(label), isDashed: false });
		return;
	}
	const [, left, arrow = "", right] = MESSAGE_PATTERN.exec(path) ?? [];
	if (left === undefined || right === undefined) {
		if (label || /->|<-/.test(path)) throw new SourceError(`"${text}" is not a message, such as Client -> Server : request.`);
		find(path.trim());
		return;
	}
	const [first, second] = [find(left), find(right.trim())];
	const isLeftwards = arrow.startsWith("<");
	const size = measureLabel(label, MAX_LABEL_WIDTH, LABEL_SIZE);
	steps.push({ kind: "message", from: isLeftwards ? second : first, to: isLeftwards ? first : second, label, size, isDashed: arrow.includes("--") });
}

function measureNote(label: string): Size {
	const { width, height } = measureLabel(label, MAX_LABEL_WIDTH, LABEL_SIZE);
	return { width: width + 20, height: height + 14 };
}

/** As close to each other as their names, and the messages between them, allow. */
function placeParticipants(heads: readonly Size[], steps: readonly Step[]): { positions: number[]; width: number } {
	/** The room that each participant needs at its left and right, besides its name. */
	const reach = heads.map(({ width }) => ({ left: width / 2, right: width / 2 }));
	const spans: { from: number; to: number; width: number }[] = [];
	for (const { kind, from, to, size } of steps) {
		if (from !== to) spans.push({ from: Math.min(from, to), to: Math.max(from, to), width: size.width + (kind === "note" ? 0 : 36) });
		else {
			const own = reach[from];
			if (!own) continue;
			if (kind === "note") own.left = Math.max(own.left, size.width / 2);
			own.right = Math.max(own.right, kind === "note" ? size.width / 2 : LOOP.width + size.width + 10);
		}
	}

	const positions: number[] = [];
	heads.forEach((_, i) => {
		let x = (positions[i - 1] ?? 0) + (reach[i - 1]?.right ?? 0) + (reach[i]?.left ?? 0) + (i > 0 ? GAP : 0);
		for (const span of spans) if (span.to === i) x = Math.max(x, (positions[span.from] ?? 0) + span.width);
		positions.push(x);
	});
	return { positions, width: (positions.at(-1) ?? 0) + (reach.at(-1)?.right ?? 0) };
}

function drawStep({ kind, from, to, label, size, isDashed }: Step, positions: readonly number[], y: number): { html: string; bottom: number } {
	const [start, end] = [positions[from] ?? 0, positions[to] ?? 0];
	const html = parseEscapedInline(label);
	const className = `markdown-figure-edge${isDashed ? " markdown-figure-dashed" : ""}`;
	if (kind === "note") {
		const center = { x: (start + end) / 2, y: y + 12 + size.height / 2 };
		const box = { width: Math.max(size.width, end - start + 40), height: size.height };
		return { html: renderRect(center, box, 4, "markdown-figure-note") + renderTextBox(center, size, html, "markdown-figure-small"), bottom: y + 16 + size.height };
	}
	if (from === to) {
		const top = y + 16;
		const bottom = top + Math.max(LOOP.height, size.height);
		const line = renderPath([{ x: start, y: top }, { x: start + LOOP.width, y: top }, { x: start + LOOP.width, y: bottom }, { x: start + 7, y: bottom }], className);
		const tip = renderArrowhead({ x: start + 10, y: bottom }, { x: start + 1, y: bottom }, "markdown-figure-edge-tip", 10);
		const text = label && renderTextBox({ x: start + LOOP.width + 6 + size.width / 2, y: (top + bottom) / 2 }, size, html, "markdown-figure-small");
		return { html: line + tip + text, bottom: bottom + 6 };
	}
	const lineY = y + size.height + 16;
	const side = Math.sign(end - start);
	const line = renderPath([{ x: start, y: lineY }, { x: end - side * 7, y: lineY }], className);
	const tip = renderArrowhead({ x: start, y: lineY }, { x: end - side, y: lineY }, "markdown-figure-edge-tip", 10);
	const text = label && renderTextBox({ x: (start + end) / 2, y: lineY - 5 - size.height / 2 }, size, html, "markdown-figure-small markdown-figure-over-line");
	return { html: line + tip + text, bottom: lineY + 6 };
}
