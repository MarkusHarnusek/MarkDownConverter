import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import type { GraphEdge, GraphNode, Mark } from "./graph.ts";
import { TEXT_SIZE, measureLabel } from "../../core/diagram/text-size.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { toPlainText } from "../../core/plain-text.ts";
import { SourceError, atLine } from "../../core/source-error.ts";
import { readIndentedLines, renderFramed } from "../frame.ts";
import { renderRect, renderTextBox } from "../svg.ts";
import { splitLabel } from "./flow.ts";
import { readDirection, renderGraph } from "./graph.ts";

/*
 * #er and #class: boxes with rows in them. A line at the margin is a box or a connection, and the
 * indented lines below a box are its rows.
 */

interface Row {
	/** Markdown. */
	text: string;
	/** Muted, at the right: a type, or a key. */
	note: string;
	isStrong?: boolean;
	/** Starts a new part of the box. */
	hasLine?: boolean;
}

interface Entity {
	name: string;
	/** Above the name, such as `interface`. */
	kind: string;
	rows: Row[];
}

interface Diagram {
	entities: Entity[];
	edges: GraphEdge[];
}

const HEADING_HEIGHT = 34;
const KIND_HEIGHT = 16;
const ROW_HEIGHT = 24;
const PADDING = 12;
const NOTE_GAP = 20;
const GAPS = { nodeGap: 44, layerGap: 76, hasOwnPorts: true };

/** Reads the lines. `readConnection` returns null for a line that is a box. */
function readDiagram(
	block: Block,
	readConnection: (text: string, find: (name: string) => number) => GraphEdge | null,
	readEntity: (text: string) => Pick<Entity, "name" | "kind">,
	readRow: (text: string) => Row,
): Diagram {
	const entities: Entity[] = [];
	const find = (name: string): number => {
		const index = entities.findIndex((entity) => entity.name === name);
		return index === -1 ? entities.push({ name, kind: "", rows: [] }) - 1 : index;
	};

	let current: Entity | undefined;
	const edges: GraphEdge[] = [];
	for (const { text, indent, line } of readIndentedLines(block)) {
		atLine(line, () => {
			if (indent > 0) {
				if (!current) throw new SourceError(`"${text}" is indented, but there is nothing above it that it belongs to.`);
				current.rows.push(readRow(text));
				return;
			}
			const edge = readConnection(text, find);
			if (edge) {
				edges.push(edge);
				current = undefined;
				return;
			}
			const { name, kind } = readEntity(text);
			current = entities[find(name)];
			if (current && kind) current.kind = kind;
		});
	}
	if (entities.length === 0) throw new SourceError(`This #${block.tag.name} is empty. Write a name, and what belongs to it indented below.`);
	return { entities, edges };
}

/* === #er === */

const ER_CONNECTION_PATTERN = /^(.+?)\s+([\dnm*]+(?:\.\.[\dnm*]+)?)\s*--?\s*([\dnm*]+(?:\.\.[\dnm*]+)?)\s+(.+)$/i;

/**
 * `#er[title](right)`: tables with their columns, `id PK` or `name : text`, and connections such as
 * `Customer 1--n Order : places`.
 */
export function renderEntities(block: Block, context: ConversionContext): string {
	return renderFramed("er", block, context, () => {
		const direction = readDirection(block.tag.options, "er");
		const { entities, edges } = readDiagram(
			block,
			(text, find) => {
				const [path, label] = splitLabel(text);
				const [, from, startText, endText, to] = ER_CONNECTION_PATTERN.exec(path) ?? [];
				if (from === undefined || to === undefined) {
					if (path.includes("--")) throw new SourceError(`"${text}" is not a connection, such as Customer 1--n Order : places.`);
					return null;
				}
				return { from: find(from), to: find(to), label, startText, endText };
			},
			(name) => ({ name, kind: "" }),
			(text) => {
				const [, column = text, keys = ""] = /^(.*?)((?:\s+(?:PK|FK|UK))*)$/.exec(text) ?? [];
				const [name, type] = splitType(column);
				return { text: name, note: [type, keys.trim()].filter(Boolean).join(" "), isStrong: /\bPK\b/.test(keys) };
			},
		);
		const connections = edges.map(
			({ from, to, label, startText, endText }) =>
				`${entities[from]?.name} ${startText} to ${endText} ${entities[to]?.name}${label && ` (${toPlainText(label)})`}`,
		);
		return renderGraph(entities.map(toGraphNode), edges, { direction, ...GAPS }, describe("Data model", entities, connections));
	});
}

/** `name : type`, or `name: type`. */
function splitType(text: string): [name: string, type: string] {
	const [, name, type] = /^([^:]+?)\s*:\s*(.+)$/.exec(text) ?? [];
	return name === undefined || type === undefined ? [text, ""] : [name, type];
}

/* === #class === */

interface Relation {
	/** The mark is at the right end of the connection as it is written here. */
	mark?: Mark;
	isDashed?: boolean;
	/** Which class goes further up: the one with the mark, or the other. */
	isMarkOnTop?: boolean;
	meaning: string;
}

/** Written towards the right. Each also works the other way round. */
const RELATIONS: Readonly<Record<string, Relation>> = {
	"--|>": { mark: "triangle", isMarkOnTop: true, meaning: "is a" },
	"..|>": { mark: "triangle", isDashed: true, isMarkOnTop: true, meaning: "implements" },
	"-->": { mark: "open-arrow", meaning: "uses" },
	"..>": { mark: "open-arrow", isDashed: true, meaning: "depends on" },
	"--o": { mark: "diamond", isMarkOnTop: true, meaning: "is part of" },
	"--*": { mark: "filled-diamond", isMarkOnTop: true, meaning: "belongs to" },
	"--": { meaning: "is connected to" },
};
const MIRRORED: Readonly<Record<string, string>> = { "<|--": "--|>", "<|..": "..|>", "<--": "-->", "<..": "..>", "o--": "--o", "*--": "--*" };
const CLASS_CONNECTION_PATTERN = /^(.+?)\s+(?:"([^"]*)"\s*)?(<\|--|<\|\.\.|<--|<\.\.|o--|\*--|--\|>|\.\.\|>|-->|\.\.>|--o|--\*|--)\s*(?:"([^"]*)")?\s+(.+)$/;

/**
 * `#class[title](right)`: classes with their members, a method being one with brackets, and
 * connections such as `Dog --|> Animal` or `Order "1" *-- "n" Item : contains`.
 */
export function renderClasses(block: Block, context: ConversionContext): string {
	return renderFramed("class", block, context, () => {
		const direction = readDirection(block.tag.options, "class");
		const facts: string[] = [];
		const { entities, edges } = readDiagram(
			block,
			(text, find) => {
				const [path, label] = splitLabel(text);
				const [, left, leftText, sign = "", rightText, right] = CLASS_CONNECTION_PATTERN.exec(path) ?? [];
				if (left === undefined || right === undefined) return null;
				const mirrored = MIRRORED[sign];
				const relation = RELATIONS[mirrored ?? sign];
				if (!relation) return null;

				const plain = { name: left, text: leftText };
				const marked = { name: right, text: rightText };
				const [source, target] = mirrored ? [marked, plain] : [plain, marked];
				facts.push(`${source.name} ${relation.meaning} ${target.name}${label && ` (${toPlainText(label)})`}`);
				// The order they are found in is also the order they are drawn in.
				const indexes = { [left]: find(left), [right]: find(right) };
				const [top, bottom] = relation.isMarkOnTop ? [target, source] : [source, target];
				return {
					from: indexes[top.name] ?? 0,
					to: indexes[bottom.name] ?? 0,
					label,
					startText: top.text,
					endText: bottom.text,
					isDashed: relation.isDashed,
					...(relation.isMarkOnTop ? { startMark: relation.mark } : { endMark: relation.mark }),
				};
			},
			(text) => {
				const kind = /<<\s*(.+?)\s*>>/.exec(text)?.[1] ?? "";
				return { name: text.replace(/\s*<<.*?>>\s*/, "").trim(), kind };
			},
			(text) => ({ text, note: "" }),
		);

		for (const entity of entities) {
			const isMethod = ({ text }: Row) => text.includes("(");
			const [methods, attributes] = [entity.rows.filter(isMethod), entity.rows.filter((row) => !isMethod(row))];
			const [first, ...others] = methods;
			entity.rows = [...attributes, ...(first ? [{ ...first, hasLine: attributes.length > 0 }, ...others] : [])];
		}
		return renderGraph(entities.map(toGraphNode), edges, { direction, ...GAPS }, describe("Class diagram", entities, facts));
	});
}

/* === Drawing === */

function toGraphNode({ name, kind, rows }: Entity): GraphNode {
	const widths = [
		measureLabel(name).width * 1.05,
		measureLabel(kind).width,
		...rows.map(({ text, note, isStrong }) => measureLabel(text).width * (isStrong ? 1.05 : 1) + (note ? NOTE_GAP + measureLabel(note, Infinity, TEXT_SIZE - 2).width : 0)),
	];
	const headingHeight = HEADING_HEIGHT + (kind ? KIND_HEIGHT : 0);
	const size = {
		width: Math.max(...widths, 70) + 2 * PADDING,
		height: headingHeight + (rows.length > 0 ? rows.length * ROW_HEIGHT + 8 : 0),
	};
	const kindHtml = kind && `<span class="markdown-entity-kind">${parseEscapedInline(kind)}</span>`;
	const rowsHtml = rows.map(({ text, note, isStrong, hasLine }) => {
		const className = `markdown-entity-row${isStrong ? " markdown-entity-key" : ""}${hasLine ? " markdown-entity-divided" : ""}`;
		return `<div class="${className}"><span>${parseEscapedInline(text)}</span>${note && `<span class="markdown-entity-note">${parseEscapedInline(note)}</span>`}</div>`;
	});
	const html =
		`<div class="markdown-entity-heading" style="height: ${headingHeight}px">${kindHtml}<span>${parseEscapedInline(name)}</span></div>` +
		(rows.length > 0 ? `<div class="markdown-entity-rows">${rowsHtml.join("")}</div>` : "");
	return { ...size, draw: (center) => renderRect(center, size, 6, "markdown-figure-node") + renderTextBox(center, size, html, "markdown-entity") };
}

function describe(kind: string, entities: readonly Entity[], connections: readonly string[]): string {
	const boxes = entities.map(({ name, rows }) => {
		const members = rows.map(({ text, note }) => [toPlainText(text), note].filter(Boolean).join(" "));
		return name + (members.length > 0 ? ` with ${members.join(", ")}` : "");
	});
	return `${kind}: ${[...boxes, ...connections].join("; ")}`;
}
