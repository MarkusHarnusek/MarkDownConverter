import { isCalculationDelimiter } from "../elements/calculation.ts";
import { isCodeFence } from "../elements/code-block.ts";
import { isFormattedCodeEnd, matchFormattedCodeStart } from "../elements/formatted-code-block.ts";
import { isHeading } from "../elements/heading.ts";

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
 * Tags inside code (#codefs, ``` and #cal) are text.
 *
 * The boxes of elements/knowledge/ can also be a single line, `#key The text`: they need their
 * end tag only when more lines belong to them.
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
const TITLED_TAGS: ReadonlySet<string> = new Set(["exam", "cards", "toc", "glossary", ...BOX_TAGS]);

/** The blocks that hold other markdown. */
export type BlockName = "q" | "cards" | "exam" | (typeof BOX_TAGS)[number];

interface BlockRule {
	/** The tags that split the block into sections. */
	sections: ReadonlySet<string>;
	/** The blocks that cannot be inside it: one of them ends it when its end tag is missing. */
	endedBy: ReadonlySet<string>;
	/** Without an end tag, a tag with text on its line is a block of that one line. */
	canBeLine?: boolean;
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

/** Index of the bracket that closes the one `text` starts with, or -1. Brackets may be nested. */
function findClosing(text: string, open: string, close: string): number {
	if (!text.startsWith(open)) return -1;
	let depth = 0;
	for (let i = 0; i < text.length; i++) {
		if (text[i] === open) depth++;
		else if (text[i] === close && --depth === 0) return i;
	}
	return -1;
}

/** Splits comma-separated options, in lower case. */
export function splitOptions(options: string | null): string[] {
	return (options ?? "")
		.split(",")
		.map((option) => option.trim().toLowerCase())
		.filter((option) => option !== "");
}

/** Tells apart the lines inside code, where tags are text. Give it every line in order. */
export class CodeTracker {
	private inside: "formatted" | "calculation" | "fence" | null = null;

	/** Whether `line` is inside a code block, or opens or closes one. */
	isCode(line: string): boolean {
		// Code that a tag line mentions, such as `#hint Use #codefs(c)`, is not a block.
		if (this.inside === null && STRUCTURE_TAGS.has(parseTag(line)?.name ?? "")) return false;

		switch (this.inside) {
			case "formatted":
				if (isFormattedCodeEnd(line)) this.inside = null;
				return true;
			case "calculation":
				if (isCalculationDelimiter(line)) this.inside = null;
				return true;
			case "fence":
				if (isCodeFence(line)) this.inside = null;
				return true;
			case null:
				if (matchFormattedCodeStart(line) !== null) this.inside = "formatted";
				else if (isCalculationDelimiter(line)) this.inside = "calculation";
				else if (isCodeFence(line)) this.inside = "fence";
				return this.inside !== null;
		}
	}
}

/**
 * Reads the block that starts at `source.lines[start]`, or returns null when none does. A block
 * without its end tag ends before the next block that cannot be inside it, and otherwise at the
 * next heading (an exam: at the end), so that one missing tag does not swallow the page. A box
 * with text on its line is then only that line.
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
	let firstHeading: number | null = null;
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
		if (firstHeading === null && tag.name !== "exam" && isHeading(line)) firstHeading = i;
	}
	if (rule.canBeLine && tag.content !== "") return { ...block(start + 1, false), closed: true };
	return block(firstHeading ?? end, false);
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
