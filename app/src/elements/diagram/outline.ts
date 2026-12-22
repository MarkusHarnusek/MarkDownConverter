import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import type { LayoutEdge } from "../../core/diagram/layout.ts";
import type { Size } from "../../core/diagram/text-size.ts";
import type { Point } from "../svg.ts";
import { layoutGraph } from "../../core/diagram/layout.ts";
import { measureLabel } from "../../core/diagram/text-size.ts";
import { ICONS } from "../../core/icons.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { toPlainText } from "../../core/plain-text.ts";
import { SourceError } from "../../core/source-error.ts";
import { readIndentedLines, renderFramed } from "../frame.ts";
import { splitPair } from "../self-test/answers.ts";
import { renderDiagram, renderRect, renderTextBox } from "../svg.ts";
import { getCurve } from "./graph.ts";

/* #tree and #mindmap: indented text. What is indented further belongs to the line above it. */

interface Item {
	/** Markdown. */
	text: string;
	children: Item[];
}

const MAX_ITEMS = 200;

/** The lines as a tree. A list marker in front of them is left out. */
function readOutline(block: Block): Item[] {
	const root: Item = { text: "", children: [] };
	/** The items that the next line can belong to, from the outside in. */
	const open = [{ item: root, indent: -1 }];
	const lines = readIndentedLines(block);
	if (lines.length === 0) throw new SourceError(`This #${block.tag.name} is empty. Write its text below it, and indent what belongs to the line above.`);
	if (lines.length > MAX_ITEMS) throw new SourceError(`A #${block.tag.name} has up to ${MAX_ITEMS} lines.`);
	for (const { text, indent } of lines) {
		while (open.length > 1 && (open.at(-1)?.indent ?? -1) >= indent) open.pop();
		const item: Item = { text: text.replace(/^[-*+]\s+/, ""), children: [] };
		open.at(-1)?.item.children.push(item);
		open.push({ item, indent });
	}
	return root.children;
}

/* === #tree === */

/** `#tree[title]`: a list with lines. A name that ends with `/` is a folder, and gives all of them icons. */
export function renderTree(block: Block, context: ConversionContext): string {
	return renderFramed("tree", block, context, () => {
		const items = readOutline(block);
		const isFolder = ({ text }: Item) => /\/`?$/.test(splitPair(text)?.left ?? text);
		const hasFolder = (item: Item): boolean => isFolder(item) || item.children.some(hasFolder);
		const hasIcons = items.some(hasFolder);

		const renderItems = (list: readonly Item[]): string => {
			const rows = list.map((item) => {
				const pair = splitPair(item.text);
				const icon = hasIcons ? (isFolder(item) || item.children.length > 0 ? ICONS.folder : ICONS.note) : "";
				const comment = pair?.right ? `<span class="markdown-tree-comment">${parseEscapedInline(pair.right)}</span>` : "";
				return (
					`<li><div class="markdown-tree-item">${icon}<span>${parseEscapedInline(pair?.left ?? item.text)}</span>${comment}</div>` +
					`${item.children.length > 0 ? renderItems(item.children) : ""}</li>`
				);
			});
			return `<ul class="markdown-tree-list">${rows.join("")}</ul>`;
		};
		return `<div class="markdown-tree">${renderItems(items)}</div>`;
	});
}

/* === #mindmap === */

interface Branch extends Size {
	item: Item;
	depth: number;
	label: Size;
}

const MINDMAP_GAPS = { nodeGap: 12, layerGap: 44 };
const MAX_TEXT_WIDTH = 150;

/** `#mindmap[title]`: the first line is in the middle, and its branches go to both sides. */
export function renderMindMap(block: Block, context: ConversionContext): string {
	return renderFramed("mindmap", block, context, () => {
		const outline = readOutline(block);
		// The text on the tag line is the middle, wherever the other lines start.
		const [first, ...others] = outline;
		const root = first && block.tag.content && first.children.length === 0 ? { ...first, children: others } : first;
		if (!root || (root === first && others.length > 0)) {
			throw new SourceError("A #mindmap has one line in the middle. Indent all other lines below it.");
		}

		// The first branches go to the right, until both sides are about equally tall.
		const countLeaves = (item: Item): number => item.children.reduce((sum, child) => sum + countLeaves(child), 0) || 1;
		const total = countLeaves(root);
		let taken = 0;
		const split = root.children.findIndex((child) => {
			taken += countLeaves(child);
			return taken >= total / 2;
		});
		const right = layoutSide(root, root.children.slice(0, split + 1));
		const left = layoutSide(root, root.children.slice(split + 1));

		// Both sides start at the middle of the root, one of them mirrored.
		const above = Math.max(right.root.y, left.root.y);
		const below = Math.max(right.height - right.root.y, left.height - left.root.y);
		const center = { x: left.width - left.root.x, y: above };
		const place = (side: Side, sign: 1 | -1) => ({ x, y }: Point): Point => ({ x: center.x + sign * (x - side.root.x), y: center.y + y - side.root.y });
		const content = [drawSide(right, place(right, 1)), drawSide(left, place(left, -1)), drawBranch(right.branches[0], center)];
		const size = { width: center.x + right.width - right.root.x, height: above + below };
		return renderDiagram(size, `Mind map: ${describe(root)}`, content.join(""));
	});
}

interface Side extends Size {
	/** The root comes first. */
	branches: Branch[];
	nodes: Point[];
	paths: Point[][];
	/** The middle of the root. */
	root: Point;
}

function layoutSide(root: Item, children: readonly Item[]): Side {
	const branches: Branch[] = [];
	const edges: LayoutEdge[] = [];
	const add = (item: Item, depth: number, itemChildren: readonly Item[]): number => {
		const label = measureLabel(item.text, MAX_TEXT_WIDTH);
		const [horizontal, vertical] = depth === 0 ? [36, 22] : depth === 1 ? [24, 14] : [10, 4];
		const index = branches.push({ item, depth, label, width: label.width + horizontal, height: label.height + vertical }) - 1;
		for (const child of itemChildren) edges.push({ from: index, to: add(child, depth + 1, child.children), label: null });
		return index;
	};
	add(root, 0, children);
	const { nodes, edges: paths, width, height } = layoutGraph(branches, edges, { direction: "right", align: "start", ...MINDMAP_GAPS });
	return { branches, nodes, paths: paths.map(({ points }) => points), width, height, root: nodes[0] ?? { x: 0, y: 0 } };
}

function drawSide({ branches, nodes, paths, root }: Side, place: (point: Point) => Point): string {
	const lines = paths.map((points) => `<path class="markdown-figure-edge" d="${getCurve(points.map(place), false)}"/>`);
	const boxes = branches.slice(1).map((branch, i) => {
		const center = place(nodes[i + 1] ?? { x: 0, y: 0 });
		return drawBranch(branch, center, center.x < place(root).x);
	});
	return lines.join("") + boxes.join("");
}

/** The middle is filled, the main branches have a frame, and the rest is only text. */
function drawBranch(branch: Branch | undefined, center: Point, isLeft = false): string {
	if (!branch) return "";
	const { item, depth, label } = branch;
	const className = depth === 0 ? "markdown-mindmap-root" : depth === 1 ? "" : isLeft ? "markdown-figure-box-end" : "markdown-figure-box-start";
	const text = renderTextBox(center, label, parseEscapedInline(item.text), className);
	if (depth === 0) return renderRect(center, branch, branch.height / 2, "markdown-figure-point") + text;
	return (depth === 1 ? renderRect(center, branch, 6, "markdown-figure-node") : "") + text;
}

function describe({ text, children }: Item): string {
	return toPlainText(text) + (children.length > 0 ? ` (${children.map(describe).join(", ")})` : "");
}
