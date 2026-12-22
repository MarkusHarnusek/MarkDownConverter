import type { BlockIssue, CardSet, Definition, DocumentMeta, Exam, Goal, Heading, MetaIssue, PageNode, Question } from "../types/index.ts";
import { convertMarkdown } from "./block-parser.ts";

/**
 * Converts markdown to HTML, and keeps what the host page needs afterwards: the meta data, the
 * code of each `#codefs` block for its copy buttons, the headings, the questions, exams and flash
 * cards, the definitions and learning goals, and where the current page sits in the page structure.
 *
 * Call `attachMarkdown` on the element that shows the HTML, to make its controls work.
 */
export class MarkdownConverter {
	/** Number of headings in the last conversion. */
	headingCount = 0;

	/** Headings of the last converted page, indexed by their id. findHeading looks one up by its text. */
	headings: Heading[] = [];

	/** Index of the last converted page's path in flatStructure, or -1 when it is not there. */
	currentPageIndex = 0;

	/** Plain text of each `#codefs` block of the last conversion, indexed by its `data-code-index`. */
	codeBlocks: string[] = [];

	/** Meta data of the last converted page, or null when it has no `#meta` section. */
	meta: DocumentMeta | null = null;

	/** What is wrong with the meta section of the last converted page. */
	metaIssues: MetaIssue[] = [];

	/** Questions of the last converted page, indexed by their `data-question-index`. */
	questions: Question[] = [];

	/** Exams of the last converted page, indexed by their `data-exam-index`. */
	exams: Exam[] = [];

	/** Flash card collections of the last converted page, indexed by their `data-set-index`. */
	cardSets: CardSet[] = [];

	/** `#def` definitions of the last converted page. Their boxes have the ids `md-def-0`, `md-def-1`… */
	definitions: Definition[] = [];

	/** Learning goals of the last converted page, indexed by their `data-goal-index`. */
	goals: Goal[] = [];

	/** What is wrong with the custom blocks of the last converted page. */
	issues: BlockIssue[] = [];

	/** Every page path, in navigation order. */
	flatStructure: string[];

	/** The pages as a tree, for sidebar navigation. */
	contentStructure: PageNode[];

	constructor(flatStructure: string[], contentStructure: PageNode[] = []) {
		this.flatStructure = flatStructure;
		this.contentStructure = contentStructure;
	}

	/** Fetches a markdown file. Logs the error and returns "" when the response is not OK. */
	async loadMarkdown(path: string): Promise<string> {
		const response = await fetch(path);
		if (!response.ok) {
			console.error(`Failed to load markdown file: ${response.statusText}`);
			return "";
		}
		return response.text();
	}

	/** Converts `md` to HTML. `path` is the page's path in flatStructure; it sets currentPageIndex. */
	convert(md: string, path: string): string {
		this.currentPageIndex = this.flatStructure.indexOf(path);

		const result = convertMarkdown(md);
		this.codeBlocks = result.codeBlocks;
		this.headingCount = result.headingCount;
		this.headings = result.headings;
		this.meta = result.meta;
		this.metaIssues = result.metaIssues;
		this.questions = result.questions;
		this.exams = result.exams;
		this.cardSets = result.cardSets;
		this.definitions = result.definitions;
		this.goals = result.goals;
		this.issues = result.issues;
		return result.html;
	}

	/** The display name of the page at `path` in contentStructure, or "Unknown Page". */
	getPageName(path: string): string {
		return findPageName(this.contentStructure, path) || "Unknown Page";
	}
}

function findPageName(pages: readonly PageNode[], path: string): string | null {
	for (const page of pages) {
		if (page.path === path) {
			return page.name;
		}
		if (page.children) {
			const found = findPageName(page.children, path);
			if (found) return found;
		}
	}
	return null;
}
