import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import type { GraphEdge, GraphNode } from "./graph.ts";
import { measureLabel } from "../../core/diagram/text-size.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { toPlainText } from "../../core/plain-text.ts";
import { SourceError, atLine } from "../../core/source-error.ts";
import { readLines, renderFramed } from "../frame.ts";
import { renderCircle, renderPath, renderRect, renderTextBox } from "../svg.ts";
import { GRAPH_GAPS, readDirection, renderGraph } from "./graph.ts";

/*
 * #flow and #state: boxes and arrows, one or more per line. A node is written as its text, and the
 * same text is always the same node.
 */

/** Only a flowchart has the last two: a question, and its start or end. */
type NodeShape = "box" | "state" | "decision" | "terminal" | "start" | "end";

interface FlowNode {
	text: string;
	shape: NodeShape;
}

const ARROW_PATTERN = /\s*(<->|->|<-|→)\s*|\s+(--)\s+/;
const MAX_TEXT_WIDTH = 160;
const DECISION_TEXT_WIDTH = 110;

/** `#flow[title](right)`: `A -> B : label` per line. A text that ends with `?` is a decision, one in `( )` a start or end. */
export function renderFlow(block: Block, context: ConversionContext): string {
	return renderConnections(block, context, "Flowchart", (text) => {
		const inner = /^\((.+)\)$/.exec(text)?.[1]?.trim();
		return inner ? { text: inner, shape: "terminal" } : { text, shape: text.endsWith("?") ? "decision" : "box" };
	});
}

/** `#state[title](right)`: `State -> State : event` per line. A `*` is the start on the left of an arrow, and the end on its right. */
export function renderState(block: Block, context: ConversionContext): string {
	return renderConnections(block, context, "State machine", (text, isTarget) =>
		text === "*" ? { text: isTarget ? "end" : "start", shape: isTarget ? "end" : "start" } : { text, shape: "state" },
	);
}

function renderConnections(block: Block, context: ConversionContext, kind: string, readNode: (text: string, isTarget: boolean) => FlowNode): string {
	const { name, options } = block.tag;
	return renderFramed(name === "flow" ? "flow" : "state", block, context, () => {
		const direction = readDirection(options, name);
		const nodes: FlowNode[] = [];
		const edges: GraphEdge[] = [];
		const addNode = (text: string, isTarget: boolean): number => {
			if (text === "") throw new SourceError("An arrow needs something on both sides, such as A -> B.");
			const node = readNode(text, isTarget);
			const isMarker = (shape: NodeShape) => shape === "start" || shape === "end";
			const index = nodes.findIndex((other) => other.text === node.text && isMarker(other.shape) === isMarker(node.shape));
			const known = nodes[index];
			if (!known) return nodes.push(node) - 1;
			if (known.shape === "box") known.shape = node.shape;
			return index;
		};

		for (const { text, line } of readLines(block)) {
			atLine(line, () => {
				const [path, label] = splitLabel(text);
				const parts = path.split(ARROW_PATTERN).filter((part) => part !== undefined);
				let from = addNode((parts[0] ?? "").trim(), parts.length === 1);
				for (let i = 1; i < parts.length; i += 2) {
					const arrow = parts[i];
					const to = addNode((parts[i + 1] ?? "").trim(), arrow !== "<-");
					const isForward = arrow !== "<-";
					edges.push({
						from: isForward ? from : to,
						to: isForward ? to : from,
						label,
						startMark: arrow === "<->" ? "arrow" : undefined,
						endMark: arrow === "--" ? undefined : "arrow",
					});
					from = to;
				}
			});
		}
		if (nodes.length === 0) throw new SourceError(`This #${name} is empty. Write a connection per line, such as A -> B : label.`);

		const names = nodes.map(({ text }) => toPlainText(text));
		const facts = edges.map(({ from, to, label }) => `${names[from]} to ${names[to]}${label && ` (${toPlainText(label)})`}`);
		return renderGraph(nodes.map(toGraphNode), edges, { direction, ...GRAPH_GAPS }, `${kind}: ${(facts.length > 0 ? facts : names).join("; ")}`);
	});
}

/** `A -> B : label`. The colon needs a space on each side, so that `a:b` stays whole. */
export function splitLabel(text: string): [text: string, label: string] {
	const [, before, label] = /^(.*?)\s+::?\s+(.*)$/.exec(text) ?? [];
	return before === undefined ? [text, ""] : [before, label?.trim() ?? ""];
}

function toGraphNode({ text, shape }: FlowNode): GraphNode {
	if (shape === "start") {
		return { width: 18, height: 18, getInset: (offset) => 9 - Math.sqrt(Math.max(81 - offset * offset, 0)), draw: (at) => renderCircle(at, 9, "markdown-figure-point") };
	}
	if (shape === "end") {
		return {
			width: 24,
			height: 24,
			getInset: (offset) => 12 - Math.sqrt(Math.max(144 - offset * offset, 0)),
			draw: (at) => renderCircle(at, 12, "markdown-figure-node") + renderCircle(at, 7, "markdown-figure-point"),
		};
	}

	const label = measureLabel(text, shape === "decision" ? DECISION_TEXT_WIDTH : MAX_TEXT_WIDTH);
	const html = parseEscapedInline(text);
	if (shape === "decision") {
		// The text fits when the shares of the width and the height that it takes add up to one.
		const height = label.height * 2.1 + 22;
		const width = Math.max((label.width + 8) / (1 - (label.height + 4) / height), 80);
		return {
			width,
			height,
			getInset: (offset) => (Math.abs(offset) / (width / 2)) * (height / 2),
			draw: ({ x, y }) =>
				renderPath(
					[{ x, y: y - height / 2 }, { x: x + width / 2, y }, { x, y: y + height / 2 }, { x: x - width / 2, y }],
					"markdown-figure-node",
					true,
				) + renderTextBox({ x, y }, label, html),
		};
	}

	const isTerminal = shape === "terminal";
	const size = { width: Math.max(label.width + (isTerminal ? 40 : 28), 60), height: label.height + 20 };
	const radius = isTerminal ? size.height / 2 : shape === "state" ? 14 : 6;
	return { ...size, draw: (center) => renderRect(center, size, radius, "markdown-figure-node") + renderTextBox(center, label, html) };
}
