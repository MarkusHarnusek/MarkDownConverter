import type { Section } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { ICONS } from "../../core/icons.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";

/** The boxes that give notes a structure, and those of titled math elements and diagrams, by tag, and what their heading says. */
const BOX_LABELS = {
	def: "Definition",
	fold: "Details",
	key: "Key takeaway",
	thm: "Theorem",
	lemma: "Lemma",
	proof: "Proof",
	ex: "Example",
	mistake: "Common mistake",
	mnemonic: "Memory aid",
	tldr: "Summary",
	goals: "Learning goals",
	toc: "Contents",
	glossary: "Glossary",
	prereq: "What to know first",
	formula: "Formula",
	steps: "Derivation",
	matrix: "Matrix",
	plot: "Graph",
	geo: "Drawing",
	numline: "Number line",
	truth: "Truth table",
	unit: "Conversion",
	chem: "Reaction",
	flow: "Flowchart",
	chart: "Chart",
	tree: "Structure",
	mindmap: "Mind map",
	timeline: "Timeline",
	seq: "Sequence",
	state: "State machine",
	er: "Data model",
	class: "Classes",
	cycle: "Cycle",
	venn: "Venn diagram",
	svg: "Image",
	trace: "Trace",
} as const;

export type BoxName = keyof typeof BOX_LABELS;

/** What a box shows besides its content. */
export interface BoxOptions {
	/** Markdown, from the brackets of the tag. */
	title?: string | null;
	/** Replaces the label of the box. */
	label?: string;
	/** Added to the element as is. */
	attributes?: string;
	element?: "div" | "nav";
}

/**
 * The one frame all structure elements share: an icon, what the box is, its title, and the
 * content. The heading is a paragraph, not an `<h…>`, so boxes stay out of the outline.
 */
export function renderBox(name: BoxName, content: string, options: BoxOptions = {}): string {
	const { title = null, label = BOX_LABELS[name], attributes = "", element = "div" } = options;
	const extra = attributes && ` ${attributes}`;
	const titleText = title ? ` <span class="markdown-box-title">${parseEscapedInline(title)}</span>` : "";
	return (
		`<${element} class="markdown-box markdown-box-${name}"${extra}><p class="markdown-box-heading">${ICONS[name]}` +
		`<span class="markdown-box-text"><span class="markdown-box-label">${label}</span>${titleText}</span></p>` +
		`${renderContent(content)}</${element}>`
	);
}

/** The same frame, collapsible: a native `<details>`. Its title takes the place of the label. */
export function renderFoldingBox(name: BoxName, content: string, title: string | null): string {
	const text = title ? parseEscapedInline(title) : BOX_LABELS[name];
	return (
		`<details class="markdown-box markdown-box-${name}"><summary class="markdown-box-heading">` +
		`${ICONS[name]}<span class="markdown-box-text">${text}</span></summary>${renderContent(content)}</details>`
	);
}

function renderContent(content: string): string {
	return content && `<div class="markdown-box-content markdown-flow">${content}</div>`;
}

/** Reports a box without content, and options, which boxes do not have. */
export function checkBox({ tag, line }: Section, content: string, context: ConversionContext): void {
	if (tag.options !== null) {
		context.report(line, `#${tag.name} takes no options. Put a space before "(" to make it part of the text.`);
	}
	if (content === "") {
		context.report(line, `This #${tag.name} is empty. Write its text on the same line, or below it and end with #${tag.name}e.`);
	}
}
