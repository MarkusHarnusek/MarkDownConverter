import { findClosing } from "./brackets.ts";
import { isCalculationDelimiter } from "../elements/calculation.ts";
import { isCodeFence } from "../elements/code-block.ts";
import { isFormattedCodeEnd, matchFormattedCodeStart } from "../elements/code/formatted-code-block.ts";
import { isHeading } from "../elements/heading.ts";
import { isBlankLine } from "../elements/paragraph.ts";

/*
 * The shared way to parse blocks that hold other markdown. A block runs from `#name` to `#namee`
 * and is split into sections by the tags inside it:
 *
 *     #q(2p) The prompt       ← block tag, with options and content
 *     Body, any markdown
 *     #hint A hint            ← section tag; the lines below it belong to it
 *     #qe                     ← end tag
 *
 * Tags start their line, and are matched by their full name, so `#ex` and `#exam` stay distinct.
 * Tags inside code (#codefs, ``` and #cal) and formulas ($$) are text.
 *
 * The boxes of elements/knowledge/ can also be a single line, `#key The text`: they need their
 * end tag only when more lines belong to them. So can the blocks of elements/math/ and
 * elements/diagram/, whose lines are not markdown: each is a formula, a row, a shape or a connection.
 */

/** A line that starts with `#name`, `#name[title]`, `#name(options)` or `#name[title](options)`. */
export interface BlockTag {
	name: string;
	/** Only for the tags that take a title; for others, brackets are part of `content`. */
	title: string | null;
	options: string | null;
	/** What follows on the line, trimmed. */
	content: string;
}

/** Consecutive source lines, and where they are, for reporting problems. */
export interface SourceLines {
	lines: readonly string[];
	/** Line number of `lines[0]` in the source, counted from 1. */
	firstLine: number;
}

/** A tag and the lines that belong to it. */
export interface Section extends SourceLines {
	tag: BlockTag;
	/** Line number of the tag. */
	line: number;
}

export interface Block extends Section {
	/** Index of the first line after the block. */
	end: number;
	/** False when its end tag is missing. */
	closed: boolean;
}

const TAG_NAME_PATTERN = /^#([a-z]+)(?=[\s([]|$)/;
/** The boxes of elements/knowledge/. */
const BOX_TAGS = ["def", "fold", "key", "thm", "lemma", "proof", "ex", "mistake", "mnemonic", "tldr", "goals", "prereq"] as const;
const BOX_SECTIONS: Readonly<Partial<Record<(typeof BOX_TAGS)[number], readonly string[]>>> = {
	ex: ["solution", "step"],
	mistake: ["wrong", "right", "explain"],
};
/** The blocks of elements/math/. */
const MATH_TAGS = ["formula", "steps", "matrix", "geo", "numline"] as const;
/** The blocks of elements/diagram/. `#fig` is not one of them: it holds markdown. */
const DIAGRAM_TAGS = ["flow", "chart", "tree", "mindmap", "timeline", "seq", "state", "er", "class", "cycle", "venn", "svg"] as const;
const RAW_TAGS = [...MATH_TAGS, ...DIAGRAM_TAGS] as const;
/**
 * The blocks of elements/code/ whose lines are not markdown. `#out` takes no title, since output
 * may start with a bracket. `#tabs` is not one of them: it holds `#codefs` blocks.
 */
const CODE_TAGS = ["out", "trace"] as const;
/** The blocks of elements/layout/. `#vs` is a table, so its lines are not markdown. */
const LAYOUT_TAGS = ["cols", "vs", "quote"] as const;
/** The tags that are always a single line, with everything in their brackets. */
const MATH_LINE_TAGS = ["plot", "truth", "unit", "chem"] as const;
const TITLED_TAGS: ReadonlySet<string> = new Set([
	"exam",
	"cards",
	"toc",
	"glossary",
	"fig",
	"trace",
	"quote",
	...BOX_TAGS,
	...RAW_TAGS,
	...MATH_LINE_TAGS,
]);

/** The blocks that run up to an end tag. */
export type BlockName = "q" | "cards" | "exam" | "fig" | "tabs" | (typeof BOX_TAGS)[number] | (typeof RAW_TAGS)[number] | (typeof CODE_TAGS)[number] | (typeof LAYOUT_TAGS)[number];
export type MathLineName = (typeof MATH_LINE_TAGS)[number];

interface BlockRule {
	/** The tags that split the block into sections. */
	sections: ReadonlySet<string>;
	/** The blocks that cannot be inside it: one of them ends it when its end tag is missing. */
	endedBy: ReadonlySet<string>;
	/** Without an end tag, a tag with text on its line is a block of that one line. */
	canBeLine?: boolean;
	/** Its lines are not markdown. Without an end tag, it also ends at a blank line. */
	isRaw?: boolean;
}

const BLOCKS: ReadonlyMap<string, BlockRule> = new Map<BlockName, BlockRule>([
	[
		"q",
		{
			sections: new Set(["mc", "tf", "input", "match", "order", "label", "a", "hint", "explain", "solution", "step"]),
			endedBy: new Set(["q", "exam", "cards"]),
		},
	],
	["cards", { sections: new Set(["card", "back"]), endedBy: new Set(["q", "exam", "cards"]) }],
	["exam", { sections: new Set(), endedBy: new Set(["exam"]) }],
	...BOX_TAGS.map((name): [BlockName, BlockRule] => [
		name,
		{ sections: new Set(BOX_SECTIONS[name]), endedBy: new Set([name]), canBeLine: true },
	]),
	["fig", { sections: new Set(), endedBy: new Set(["fig", "q", "exam", "cards"]), canBeLine: true }],
	...RAW_TAGS.map((name): [BlockName, BlockRule] => [
		name,
		{ sections: new Set(), endedBy: new Set(["q", "exam", "cards", "fig", ...BOX_TAGS, ...RAW_TAGS, ...CODE_TAGS]), canBeLine: true, isRaw: true },
	]),
	["tabs", { sections: new Set(), endedBy: new Set(["tabs", "q", "exam", "cards"]) }],
	...CODE_TAGS.map((name): [BlockName, BlockRule] => [
		name,
		{
			sections: new Set(),
			endedBy: new Set(["q", "exam", "cards", "fig", "tabs", ...BOX_TAGS, ...RAW_TAGS, ...CODE_TAGS]),
			canBeLine: name === "out",
			isRaw: true,
		},
	]),
	["cols", { sections: new Set(["col"]), endedBy: new Set(["cols", "q", "exam", "cards"]) }],
	[
		"vs",
		{ sections: new Set(), endedBy: new Set(["q", "exam", "cards", "fig", "tabs", ...BOX_TAGS, ...RAW_TAGS, ...CODE_TAGS, ...LAYOUT_TAGS]), isRaw: true },
	],
	["quote", { sections: new Set(), endedBy: new Set(["quote", "q", "exam", "cards"]), canBeLine: true }],
]);

const STRUCTURE_TAGS: ReadonlySet<string> = new Set(
	[...BLOCKS].flatMap(([name, { sections }]) => [name, `${name}e`, ...sections]),
);

export function parseTag(line: string): BlockTag | null {
	const name = TAG_NAME_PATTERN.exec(line)?.[1];
	if (name === undefined) return null;

	let rest = line.slice(name.length + 1);
	const take = (open: string, close: string): string | null => {
		const end = findClosing(rest, open, close);
		if (end === -1) return null;
		const inner = rest.slice(1, end).trim();
		rest = rest.slice(end + 1);
		return inner;
	};

	const title = TITLED_TAGS.has(name) ? take("[", "]") : null;
	const options = take("(", ")");
	return { name, title: title || null, options, content: rest.trim() };
}

/** Splits comma-separated options, in lower case. */
export function splitOptions(options: string | null): string[] {
	return (options ?? "")
		.split(",")
		.map((option) => option.trim().toLowerCase())
		.filter((option) => option !== "");
}

/** A formula on one line, or the first line of a longer one. Text behind it makes it part of a paragraph. */
const FORMULA_LINE_PATTERN = /^\$\$(?:\\.|[^\\$])+\$\$\s*$/;
const FORMULA_START_PATTERN = /^\$\$(?!.*\$\$)/;
const FORMULA_END_PATTERN = /\$\$\s*$/;

type CodeKind = "formatted" | "calculation" | "fence" | "formula";

/** Tells apart the lines inside code and formulas, where tags are text. Give it every line in order. */
export class CodeTracker {
	private inside: CodeKind | null = null;

	/** Whether the last line leaves a block open. */
	get isOpen(): boolean {
		return this.inside !== null;
	}

	/** Whether `line` is inside a code block or formula, or opens or closes one. */
	isCode(line: string): boolean {
		return this.kindOf(line) !== null;
	}

	/** What the block is that `line` belongs to, or null. */
	kindOf(line: string): CodeKind | null {
		const isTag = STRUCTURE_TAGS.has(parseTag(line)?.name ?? "");
		// Code that a tag line mentions, such as `#hint Use #codefs(c)`, is not a block.
		if (this.inside === null && isTag) return null;

		switch (this.inside) {
			case "formatted":
				if (isFormattedCodeEnd(line)) this.inside = null;
				return "formatted";
			case "calculation":
				if (isCalculationDelimiter(line)) this.inside = null;
				return "calculation";
			case "fence":
				if (isCodeFence(line)) this.inside = null;
				return "fence";
			case "formula":
				// Without its end, a formula stops here, so that it does not swallow the page.
				if (isTag || isBlankLine(line) || isHeading(line)) {
					this.inside = null;
					return null;
				}
				if (FORMULA_END_PATTERN.test(line)) this.inside = null;
				return "formula";
			case null:
				if (matchFormattedCodeStart(line) !== null) this.inside = "formatted";
				else if (isCalculationDelimiter(line)) this.inside = "calculation";
				else if (isCodeFence(line)) this.inside = "fence";
				else if (FORMULA_LINE_PATTERN.test(line)) return "formula";
				else if (FORMULA_START_PATTERN.test(line)) this.inside = "formula";
				return this.inside;
		}
	}
}

/** Reads the `$$` formula that starts at `lines[start]`, or returns null. `end` is the index of the line after it. */
export function readFormula({ lines }: SourceLines, start: number): { source: string; end: number; closed: boolean } | null {
	const code = new CodeTracker();
	let end = start;
	do {
		if (code.kindOf(lines[end] ?? "") !== "formula") break;
		end++;
	} while (code.isOpen && end < lines.length);
	if (end === start) return null;
	const source = lines.slice(start, end).join("\n");
	return { source, end, closed: FORMULA_END_PATTERN.test(source) && source.trim() !== "$$" };
}

/**
 * Reads the block that starts at `source.lines[start]`, or returns null when none does. A block
 * without its end tag ends before the next block that cannot be inside it, and otherwise at the
 * next heading (an exam: at the end), so that one missing tag does not swallow the page. A box
 * with text on its line is then only that line, and so is a number line with only its range.
 */
export function readBlock(source: SourceLines, start: number): Block | null {
	const { lines, firstLine } = source;
	const tag = parseTag(lines[start] ?? "");
	const rule = tag ? BLOCKS.get(tag.name) : undefined;
	if (!tag || !rule) return null;

	const block = (end: number, closed: boolean): Block => ({
		tag,
		line: firstLine + start,
		lines: lines.slice(start + 1, closed ? end - 1 : end),
		firstLine: firstLine + start + 1,
		end,
		closed,
	});

	const code = new CodeTracker();
	/** Where a block without its end tag stops, at the latest. */
	let firstStop: number | null = null;
	let end = lines.length;

	for (let i = start + 1; i < lines.length; i++) {
		const line = lines[i] ?? "";
		if (code.isCode(line)) continue;
		const name = parseTag(line)?.name ?? "";
		if (name === `${tag.name}e`) return block(i + 1, true);
		if (rule.endedBy.has(name)) {
			end = i;
			break;
		}
		const isEnd = (tag.name !== "exam" && isHeading(line)) || (rule.isRaw && isBlankLine(line));
		if (firstStop === null && isEnd) firstStop = i;
	}
	const isLine = tag.content !== "" || (tag.name === "numline" && tag.options !== null);
	if (rule.canBeLine && isLine) return { ...block(start + 1, false), closed: true };
	return block(firstStop ?? end, false);
}

/** The same, but only for the blocks whose lines are not markdown. */
export function readRawBlock(source: SourceLines, start: number): Block | null {
	const block = readBlock(source, start);
	return block && BLOCKS.get(block.tag.name)?.isRaw ? block : null;
}

/**
 * Splits a block's lines at its section tags. `body` holds the lines before the first one. The
 * tags in a block nested in it, such as an example in a question, belong to that one.
 */
export function splitSections({ tag: { name }, lines, firstLine }: Section): { body: SourceLines; sections: Section[] } {
	const names = BLOCKS.get(name)?.sections;
	const code = new CodeTracker();
	const starts: { index: number; tag: BlockTag }[] = [];

	for (let index = 0; index < lines.length; ) {
		const line = lines[index] ?? "";
		const tag = code.isCode(line) ? null : parseTag(line);
		if (tag && names?.has(tag.name)) {
			starts.push({ index, tag });
			index++;
		} else {
			const nested = tag && readBlock({ lines, firstLine }, index);
			index = nested?.closed ? nested.end : index + 1;
		}
	}

	const slice = (from: number, to: number | undefined): SourceLines => ({
		lines: lines.slice(from, to),
		firstLine: firstLine + from,
	});
	return {
		body: slice(0, starts[0]?.index),
		sections: starts.map(({ index, tag }, i) => ({
			tag,
			line: firstLine + index,
			...slice(index + 1, starts[i + 1]?.index),
		})),
	};
}

/** Removes the blank lines around the content, which would otherwise add space inside a block. */
export function trimBlankLines({ lines, firstLine }: SourceLines): SourceLines {
	const isText = (line: string) => line.trim() !== "";
	const start = lines.findIndex(isText);
	if (start === -1) return { lines: [], firstLine };
	const end = lines.length - [...lines].reverse().findIndex(isText);
	return { lines: lines.slice(start, end), firstLine: firstLine + start };
}
