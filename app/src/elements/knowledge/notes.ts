import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import type { BoxName } from "./box.ts";
import { renderSection } from "../self-test/content.ts";
import { checkBox, renderBox, renderFoldingBox } from "./box.ts";

/* The boxes that hold any markdown and nothing else. */

/** `#key`, `#mnemonic`, `#tldr` and `#prereq`. */
export function renderNote(name: BoxName, block: Block, context: ConversionContext): string {
	return renderBox(name, renderText(block, context), { title: block.tag.title });
}

/** `#fold[title]`: closed until the reader opens it. */
export function renderFold(block: Block, context: ConversionContext): string {
	return renderFoldingBox("fold", renderText(block, context), block.tag.title);
}

/** `#def[term] meaning`. `#glossary` lists it, and links to its id. */
export function renderDefinition(block: Block, context: ConversionContext): string {
	const { title: term, content: meaning } = block.tag;
	if (!term) {
		context.report(block.line, "This #def has no term. Write #def[Term] meaning.");
		return renderBox("def", renderText(block, context));
	}
	const id = getDefinitionId(context.definitions.length);
	context.definitions.push({ term, meaning });
	return renderBox("def", renderText(block, context), { title: term, attributes: `id="${id}"` });
}

export function getDefinitionId(index: number): string {
	return `md-def-${index}`;
}

/** `#thm` and `#lemma`. Each kind is numbered on its own, from 1. */
export function renderStatement(name: "thm" | "lemma", block: Block, context: ConversionContext): string {
	const label = `${name === "thm" ? "Theorem" : "Lemma"} ${++context.statementCounts[name]}`;
	const content = renderText(block, context);
	context.unprovenStatement = label;
	return renderBox(name, content, { title: block.tag.title, label });
}

/** `#proof` names the theorem or lemma above it, unless that has a proof already, or it has a title. */
export function renderProof(block: Block, context: ConversionContext): string {
	const { title } = block.tag;
	const statement = context.unprovenStatement;
	context.unprovenStatement = null;
	const label = statement && !title ? `Proof of ${statement}` : "Proof";
	return renderBox("proof", renderText(block, context), { title, label });
}

function renderText(block: Block, context: ConversionContext): string {
	const content = renderSection(block, context);
	checkBox(block, content, context);
	return content;
}
