import type { BlockIssue, CardSet, Definition, Exam, Goal, Question } from "../types/index.ts";
import type { SourceLines } from "./block-tags.ts";

/** A heading as written. Its index in `headings` is its id. */
export interface HeadingSource {
	level: number;
	markdown: string;
}

/** Stands for deferred HTML. The private use character does not occur in text, and no rule changes it. */
const DEFERRED_PATTERN = /\uE001(\d+)\uE001/g;

/** What one conversion collects. Shared by the parser of the page and those of the blocks nested in it. */
export class ConversionContext {
	readonly codeBlocks: string[] = [];
	readonly questions: Question[] = [];
	readonly exams: Exam[] = [];
	readonly cardSets: CardSet[] = [];
	readonly issues: BlockIssue[] = [];
	readonly headings: HeadingSource[] = [];
	readonly definitions: Definition[] = [];
	readonly goals: Goal[] = [];

	/** How many `#thm` and `#lemma` there are so far. */
	readonly statementCounts = { thm: 0, lemma: 0 };
	/** How many `#fig` and `#svg` there are so far. */
	figureCount = 0;
	svgCount = 0;
	/** How many `#tabs` there are so far: each needs a name for its radio buttons. */
	tabGroupCount = 0;
	/** The meanings of the lines of `#abbr` tags, by term. */
	readonly abbreviations = new Map<string, string>();
	/** The theorem or lemma that the next `#proof` belongs to. */
	unprovenStatement: string | null = null;

	private readonly deferred: (() => string)[] = [];

	/** Converts lines to HTML, without the `markdown-body` wrapper. */
	readonly renderBlocks: (source: SourceLines) => string;

	constructor(renderBlocks: (source: SourceLines, context: ConversionContext) => string) {
		this.renderBlocks = (source) => renderBlocks(source, this);
	}

	report(line: number, message: string): void {
		this.issues.push({ line, message });
	}

	/** For HTML that depends on what comes later on the page. Returns what to put in its place until then. */
	defer(render: () => string): string {
		this.deferred.push(render);
		return `\uE001${this.deferred.length - 1}\uE001`;
	}

	/** Puts the deferred HTML in its place, once the whole page is converted. */
	insertDeferred(html: string): string {
		return html.replace(DEFERRED_PATTERN, (match, index: string) => this.deferred[Number(index)]?.() ?? match);
	}
}
