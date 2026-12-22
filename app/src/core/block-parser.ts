import type { ConversionResult, Source } from "../types/index.ts";
import type { Block, BlockName, MathLineName, Section, SourceLines } from "./block-tags.ts";
import { parseTag, readBlock, readFormula } from "./block-tags.ts";
import { ConversionContext } from "./conversion-context.ts";
import { findHeading } from "./headings.ts";
import { toPlainText } from "./plain-text.ts";
import { isCalculationDelimiter, renderCalculation } from "../elements/calculation.ts";
import { CODE_BLOCK_CLOSE, CODE_BLOCK_OPEN, isCodeFence, renderCodeLine } from "../elements/code-block.ts";
import { renderComplexity } from "../elements/code/complexity.ts";
import type { CodeNote, CodeOptions, FormattedCode } from "../elements/code/formatted-code-block.ts";
import {
	isFormattedCodeEnd,
	matchCodeNote,
	matchFormattedCodeStart,
	parseCodeOptions,
	renderFormattedCodeBlock,
} from "../elements/code/formatted-code-block.ts";
import { renderOutput } from "../elements/code/output.ts";
import { renderTabs } from "../elements/code/tabs.ts";
import { renderTrace } from "../elements/code/trace.ts";
import { renderChart } from "../elements/diagram/chart.ts";
import { renderClasses, renderEntities } from "../elements/diagram/entities.ts";
import { renderFlow, renderState } from "../elements/diagram/flow.ts";
import { renderFigure, renderRawSvg } from "../elements/diagram/image.ts";
import { renderMindMap, renderTree } from "../elements/diagram/outline.ts";
import { renderCycle, renderVenn } from "../elements/diagram/round.ts";
import { renderSequence } from "../elements/diagram/sequence.ts";
import { renderTimeline } from "../elements/diagram/timeline.ts";
import { addAbbreviations, matchAbbreviationLine } from "../elements/inline/abbreviation.ts";
import { numberFootnotes } from "../elements/inline/footnote.ts";
import { linkHeadings } from "../elements/inline/note-link.ts";
import { renderExample } from "../elements/knowledge/example.ts";
import { renderGoals } from "../elements/knowledge/goals.ts";
import { renderMistake } from "../elements/knowledge/mistake.ts";
import { renderColumns } from "../elements/layout/columns.ts";
import { renderComparison } from "../elements/layout/comparison.ts";
import { renderQuote } from "../elements/layout/quote.ts";
import { renderVocabularyRun } from "../elements/layout/vocabulary.ts";
import { renderDefinition, renderFold, renderNote, renderProof, renderStatement } from "../elements/knowledge/notes.ts";
import { renderGlossary, renderToc } from "../elements/knowledge/overview.ts";
import {
	ORDERED_LIST_CLOSE,
	ORDERED_LIST_OPEN,
	UNORDERED_LIST_CLOSE,
	UNORDERED_LIST_OPEN,
	isOrderedListItem,
	isUnorderedListItem,
	renderOrderedListItem,
	renderUnorderedListItem,
} from "../elements/list.ts";
import { reportInlineErrors } from "../elements/math/error.ts";
import {
	renderChemistry,
	renderFormulaBlock,
	renderMatrix,
	renderNamedFormula,
	renderSteps,
	renderUnit,
} from "../elements/math/formula.ts";
import { renderGeometry } from "../elements/math/geometry.ts";
import { renderNumberLine } from "../elements/math/number-line.ts";
import { renderPlot } from "../elements/math/plot.ts";
import { renderTruthTable } from "../elements/math/truth-table.ts";
import { splitMeta } from "../elements/meta.ts";
import { renderCardRun, renderCardSet } from "../elements/self-test/cards.ts";
import { renderExam } from "../elements/self-test/exam.ts";
import { renderQuestion } from "../elements/self-test/question.ts";
import { groupSignatureBlocks } from "../elements/signature.ts";
import { matchSource, renderSources } from "../elements/sources.ts";
import { TABLE_END, isTableRow, isTableSeparator, renderTableRow, renderTableStart } from "../elements/table.ts";
import { parseLine } from "./line-parser.ts";

/** Wraps every conversion. markdown-styles.css only styles what is inside it. */
const BODY_OPEN = '<div class="markdown-body">';
const BODY_CLOSE = "</div>";

/** The elements that run up to an end tag, by tag. */
const BLOCK_RENDERERS: Readonly<Record<BlockName, (block: Block, context: ConversionContext) => string>> = {
	q: (block, context) => renderQuestion(block, context),
	exam: renderExam,
	cards: renderCardSet,
	def: renderDefinition,
	fold: renderFold,
	key: (block, context) => renderNote("key", block, context),
	mnemonic: (block, context) => renderNote("mnemonic", block, context),
	tldr: (block, context) => renderNote("tldr", block, context),
	prereq: (block, context) => renderNote("prereq", block, context),
	thm: (block, context) => renderStatement("thm", block, context),
	lemma: (block, context) => renderStatement("lemma", block, context),
	proof: renderProof,
	ex: renderExample,
	mistake: renderMistake,
	goals: renderGoals,
	formula: renderNamedFormula,
	steps: renderSteps,
	matrix: renderMatrix,
	geo: renderGeometry,
	numline: renderNumberLine,
	fig: renderFigure,
	flow: renderFlow,
	chart: renderChart,
	tree: renderTree,
	mindmap: renderMindMap,
	timeline: renderTimeline,
	seq: renderSequence,
	state: renderState,
	er: renderEntities,
	class: renderClasses,
	cycle: renderCycle,
	venn: renderVenn,
	svg: renderRawSvg,
	tabs: renderTabs,
	out: renderOutput,
	trace: renderTrace,
	cols: renderColumns,
	vs: renderComparison,
	quote: renderQuote,
};

/** The math elements that are a single line, by tag. */
const LINE_RENDERERS: ReadonlyMap<string, (section: Section, context: ConversionContext) => string> = new Map(
	Object.entries<(section: Section, context: ConversionContext) => string>({
		plot: renderPlot,
		truth: renderTruthTable,
		unit: renderUnit,
		chem: renderChemistry,
	} satisfies Record<MathLineName, unknown>),
);

/**
 * Converts markdown to HTML in a single pass over its lines.
 *
 * A `#meta` section at the top is read into `meta` and left out of the HTML.
 *
 * Outside code, a line that opens a question, an exam, flash cards, a structure box, math or a
 * diagram takes every line up to its end tag: that element renders them, and converts the markdown inside with
 * a parser of its own.
 *
 * Each other line is checked against the delimited blocks first, in this order: `#codefs(lang)`
 * … `#codefe`, `#cal` … `#cal`, ``` fences and `#src[]()` lines. Any other line is a table row,
 * a list item, or goes to parseLine. A `#codefs` block is rendered once the `#note` lines right
 * below it are read. A last pass merges signature markers into blocks.
 *
 * What depends on the whole page is filled in at the very end: `#toc` and `#glossary`, the links
 * to headings of the same page, the numbers of the footnotes and their list, and the meanings of
 * abbreviations.
 * The result is wrapped in a `markdown-body` element.
 */
export function convertMarkdown(md: string): ConversionResult {
	const { meta, issues, bodyStart } = splitMeta(md);
	const context = new ConversionContext(renderBlocks);
	const firstPass = renderBlocks(
		{ lines: md.slice(bodyStart).split("\n"), firstLine: md.slice(0, bodyStart).split("\n").length },
		context,
	);
	const headings = context.headings.map(({ level, markdown }, id) => ({ id, level, text: toPlainText(markdown) }));
	const linked = linkHeadings(context.insertDeferred(firstPass), (text) => {
		const heading = findHeading(headings, text);
		if (!heading) context.report(findNoteLinkLine(md, text), `This page has no heading "${text}" to link to.`);
		return heading?.id ?? null;
	});
	const html = addAbbreviations(numberFootnotes(linked), context.abbreviations);
	reportInlineErrors(html, (source, message) => context.report(findLine(md, (line) => line.includes(source)), message));

	return {
		html: `${BODY_OPEN}\n${html}\n${BODY_CLOSE}`,
		codeBlocks: context.codeBlocks,
		headingCount: headings.length,
		headings,
		meta,
		metaIssues: issues,
		questions: context.questions,
		exams: context.exams,
		cardSets: context.cardSets,
		definitions: context.definitions,
		goals: context.goals,
		issues: context.issues,
	};
}

/** The links are found in the HTML, which has no line numbers: this looks one up in the source. */
function findNoteLinkLine(md: string, heading: string): number {
	const targets = (line: string) => [...line.matchAll(/\[\[\s*#([^\[\]]+)\]\]/g)].map(([, text = ""]) => text.trim());
	return findLine(md, (line) => targets(line).includes(heading));
}

/** The number of the first line that fits, or 1. */
function findLine(md: string, fits: (line: string) => boolean): number {
	return Math.max(md.split("\n").findIndex(fits), 0) + 1;
}

function renderBlocks(source: SourceLines, context: ConversionContext): string {
	return new BlockParser(source, context).parse();
}

/** The state of one run over the lines of a page, or of a block nested in it. Use it once. */
class BlockParser {
	private readonly source: SourceLines;
	private readonly lines: readonly string[];
	private readonly context: ConversionContext;
	private readonly html: string[] = [];

	private inUnorderedList = false;
	private inOrderedList = false;
	private inTable = false;
	private inCodeBlock = false;
	private inCalculation = false;
	private calculationLines: string[] = [];
	private inFormattedCode = false;
	// Kept after `#codefe`, and only reset by the next `#codefs`.
	private formattedCodeOptions: CodeOptions = parseCodeOptions("");
	private formattedCodeLine = 0;
	private formattedCodeLines: string[] = [];
	/** A block after its `#codefe`, which the `#note` lines right below it add to. */
	private pendingCode: (FormattedCode & { notes: CodeNote[] }) | null = null;
	private pendingSources: Source[] = [];

	constructor(source: SourceLines, context: ConversionContext) {
		this.source = source;
		this.lines = source.lines;
		this.context = context;
	}

	parse(): string {
		for (let i = 0; i < this.lines.length; ) {
			const end = this.parseContainer(i);
			if (end !== null) {
				i = end;
			} else {
				this.parseBlockLine(this.lines[i] ?? "", i);
				i++;
			}
		}
		this.closeOpenBlocks();
		return groupSignatureBlocks(this.html.join("\n"));
	}

	/**
	 * Renders the block that starts at line `start` when it is one that holds other markdown, lists
	 * the headings or definitions, or is math. Returns the index of the line after it, or null.
	 */
	private parseContainer(start: number): number | null {
		if (this.inFormattedCode || this.inCalculation || this.inCodeBlock) return null;

		const tag = parseTag(this.lines[start] ?? "");
		if (tag?.name === "toc" || tag?.name === "glossary") {
			const render = tag.name === "toc" ? renderToc : renderGlossary;
			const line = this.source.firstLine + start;
			this.closeContent();
			this.html.push(this.context.defer(() => render(tag, line, this.context)));
			return start + 1;
		}

		if (tag?.name === "card") {
			this.closeContent();
			const { html, end } = renderCardRun(this.source, start, this.context);
			this.html.push(html);
			return end;
		}

		if (tag?.name === "vocab") {
			this.closeContent();
			const { html, end } = renderVocabularyRun(this.source, start, this.context);
			this.html.push(html);
			return end;
		}

		// A line of only definitions shows nothing, and does not end a list or a table.
		const abbreviations = tag?.name === "abbr" ? matchAbbreviationLine(this.lines[start] ?? "", (message) => this.context.report(this.source.firstLine + start, message)) : null;
		if (abbreviations) {
			for (const { term, meaning } of abbreviations) {
				if (!this.context.abbreviations.has(term)) this.context.abbreviations.set(term, meaning);
			}
			return start + 1;
		}

		if (tag?.name === "bigo") {
			const line = this.source.firstLine + start;
			this.closeContent();
			this.html.push(renderComplexity({ tag, line, lines: [], firstLine: line + 1 }, this.context));
			return start + 1;
		}

		const formula = readFormula(this.source, start);
		if (formula) {
			this.closeContent();
			this.html.push(renderFormulaBlock(formula.source, this.source.firstLine + start, formula.closed, this.context));
			return formula.end;
		}

		const renderMathLine = LINE_RENDERERS.get(tag?.name ?? "");
		// With text behind it, a conversion or an equation is part of a sentence.
		const isInSentence = (tag?.name === "unit" || tag?.name === "chem") && tag.content !== "" && tag.title === null;
		if (renderMathLine && tag && tag.options !== null && !isInSentence) {
			const line = this.source.firstLine + start;
			this.closeContent();
			this.html.push(renderMathLine({ tag, line, lines: [], firstLine: line + 1 }, this.context));
			return start + 1;
		}

		const block = readBlock(this.source, start);
		if (!block) return null;

		const { name } = block.tag;
		if (!block.closed) {
			this.context.report(block.line, `This #${name} block has no #${name}e line.`);
		}
		this.closeContent();
		this.html.push(BLOCK_RENDERERS[name as BlockName](block, this.context));
		return block.end;
	}

	/** Ends the code, sources, table or list that a block interrupts. */
	private closeContent(): void {
		this.flushCode();
		this.flushSources();
		this.closeTable();
		this.closeLists();
	}

	private parseBlockLine(line: string, index: number): void {
		const lineNumber = this.source.firstLine + index;
		const formattedCodeOptions = matchFormattedCodeStart(line);
		const isInCode = this.inFormattedCode || this.inCalculation || this.inCodeBlock;
		const note = isInCode ? null : matchCodeNote(line);
		if (!note) this.flushCode();

		if (formattedCodeOptions !== null) {
			this.inFormattedCode = true;
			this.formattedCodeOptions = parseCodeOptions(formattedCodeOptions, (message) => this.context.report(lineNumber, message));
			this.formattedCodeLine = lineNumber;
			this.formattedCodeLines = [];
		} else if (isFormattedCodeEnd(line)) {
			// Kept from v1: this also fires when no block is open, and then renders the
			// previous block again.
			this.endFormattedCode();
		} else if (note) {
			this.addCodeNote(note, line, lineNumber);
		} else if (this.inFormattedCode) {
			this.formattedCodeLines.push(line);
		} else if (isCalculationDelimiter(line)) {
			if (this.inCalculation) {
				this.html.push(renderCalculation(this.calculationLines));
			}
			this.inCalculation = !this.inCalculation;
			this.calculationLines = [];
		} else if (this.inCalculation) {
			this.calculationLines.push(line);
		} else if (isCodeFence(line)) {
			this.html.push(this.inCodeBlock ? CODE_BLOCK_CLOSE : CODE_BLOCK_OPEN);
			this.inCodeBlock = !this.inCodeBlock;
		} else if (this.inCodeBlock) {
			this.html.push(renderCodeLine(line));
		} else {
			const source = matchSource(line);
			if (source) {
				this.pendingSources.push(source);
			} else {
				this.flushSources();
				this.parseContentLine(line);
			}
		}
	}

	/** Keeps the block that `#codefe` ends until it is clear which `#note` lines follow it. */
	private endFormattedCode(): void {
		const { start, marked } = this.formattedCodeOptions;
		const last = start + this.formattedCodeLines.length - 1;
		const outside = [...marked].filter((line) => line < start || line > last);
		if (this.inFormattedCode && outside.length > 0) {
			this.context.report(this.formattedCodeLine, `hl=${outside.join(", ")}: the code has lines ${start} to ${last}.`);
		}

		const index = this.context.codeBlocks.length;
		this.context.codeBlocks.push(this.formattedCodeLines.join("\n"));
		this.pendingCode = { options: this.formattedCodeOptions, lines: this.formattedCodeLines, index, notes: [] };
		this.inFormattedCode = false;
	}

	private addCodeNote(note: { line: number | null; text: string }, line: string, lineNumber: number): void {
		const code = this.pendingCode;
		if (!code) {
			if (note.line !== null) {
				this.context.report(lineNumber, "A #note explains a line of code: put it right below the #codefe of that code.");
			}
			this.flushSources();
			this.parseContentLine(line);
			return;
		}
		const { start } = code.options;
		const last = start + code.lines.length - 1;
		if (note.line === null || note.line < start || note.line > last) {
			this.context.report(lineNumber, `#note needs the number of a line of the code above it, from ${start} to ${last}, such as #note(${start}).`);
		} else if (note.text === "") {
			this.context.report(lineNumber, "This #note is empty. Write the explanation after the line number.");
		} else {
			code.notes.push({ line: note.line, text: note.text });
		}
	}

	private flushCode(): void {
		if (this.pendingCode) {
			this.html.push(renderFormattedCodeBlock(this.pendingCode));
			this.pendingCode = null;
		}
	}

	/** A line outside every delimited block: a table row, a list item, or a line for parseLine. */
	private parseContentLine(line: string): void {
		if (isTableRow(line)) {
			if (!this.inTable) {
				this.closeLists();
				// Kept from v1: indexOf finds the first line with this text, which is not
				// always this line.
				const nextLine = this.lines[this.lines.indexOf(line) + 1] ?? "";
				this.html.push(...renderTableStart(line, nextLine));
				this.inTable = true;
			} else if (!isTableSeparator(line)) {
				this.html.push(renderTableRow(line, false));
			}
		} else if (isUnorderedListItem(line)) {
			// Kept from v1: the new list opens before the other kind closes, and an open table
			// is not closed.
			if (!this.inUnorderedList) {
				this.html.push(UNORDERED_LIST_OPEN);
				this.inUnorderedList = true;
			}
			if (this.inOrderedList) {
				this.html.push(ORDERED_LIST_CLOSE);
				this.inOrderedList = false;
			}
			this.html.push(renderUnorderedListItem(line));
		} else if (isOrderedListItem(line)) {
			if (!this.inOrderedList) {
				this.html.push(ORDERED_LIST_OPEN);
				this.inOrderedList = true;
			}
			if (this.inUnorderedList) {
				this.html.push(UNORDERED_LIST_CLOSE);
				this.inUnorderedList = false;
			}
			this.html.push(renderOrderedListItem(line));
		} else {
			this.closeTable();
			this.closeLists();
			this.html.push(parseLine(line, (level, markdown) => this.context.headings.push({ level, markdown }) - 1));
		}
	}

	/** At the end of the input. An unclosed `#codefs` block is dropped. */
	private closeOpenBlocks(): void {
		this.flushCode();
		this.closeLists();
		if (this.inCodeBlock) {
			this.html.push(CODE_BLOCK_CLOSE);
		}
		this.closeTable();
		if (this.inCalculation) {
			this.html.push(renderCalculation(this.calculationLines));
		}
		this.flushSources();
	}

	private closeLists(): void {
		if (this.inUnorderedList) {
			this.html.push(UNORDERED_LIST_CLOSE);
			this.inUnorderedList = false;
		}
		if (this.inOrderedList) {
			this.html.push(ORDERED_LIST_CLOSE);
			this.inOrderedList = false;
		}
	}

	private closeTable(): void {
		if (this.inTable) {
			this.html.push(...TABLE_END);
			this.inTable = false;
		}
	}

	private flushSources(): void {
		if (this.pendingSources.length > 0) {
			this.html.push(renderSources(this.pendingSources));
			this.pendingSources = [];
		}
	}
}
