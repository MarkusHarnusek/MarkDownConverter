import type { BlockIssue, CardSet, Exam, Question } from "../types/index.ts";
import type { SourceLines } from "./block-tags.ts";

/** What one conversion collects. Shared by the parser of the page and those of the blocks nested in it. */
export class ConversionContext {
	readonly codeBlocks: string[] = [];
	readonly questions: Question[] = [];
	readonly exams: Exam[] = [];
	readonly cardSets: CardSet[] = [];
	readonly issues: BlockIssue[] = [];
	headingCount = 0;

	/** Converts lines to HTML, without the `markdown-body` wrapper. */
	readonly renderBlocks: (source: SourceLines) => string;

	constructor(renderBlocks: (source: SourceLines, context: ConversionContext) => string) {
		this.renderBlocks = (source) => renderBlocks(source, this);
	}

	report(line: number, message: string): void {
		this.issues.push({ line, message });
	}
}
