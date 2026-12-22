import type { Definition, Goal, Heading } from "./knowledge.ts";
import type { DocumentMeta, MetaIssue } from "./meta.ts";
import type { BlockIssue, CardSet, Exam, Question, SelfTestAction, SelfTestCallbacks } from "./self-test.ts";

/** A page in the hierarchical structure used for sidebar navigation. */
export interface PageNode {
	/** Display name of the page. */
	name: string;
	/** Path of the page, as listed in the flat structure. */
	path: string;
	/** Pages nested under this one. */
	children?: PageNode[];
}

/** What one conversion produces. */
export interface ConversionResult {
	/** The HTML, wrapped in a `<div class="markdown-body">` that scopes markdown-styles.css. */
	html: string;
	/** Plain text of each `#codefs` block, indexed by the block's `data-code-index`. */
	codeBlocks: string[];
	/** Number of headings. They get the ids 0, 1, 2… in document order. */
	headingCount: number;
	/** Every heading, in document order, indexed by its id. */
	headings: Heading[];
	/** Data of the `#meta` section, or null when there is none. It is not part of `html`. */
	meta: DocumentMeta | null;
	/** What is wrong with the `#meta` section; empty when nothing is. */
	metaIssues: MetaIssue[];
	/** Every question, in document order, indexed by its `data-question-index`. */
	questions: Question[];
	/** Every exam, in document order, indexed by its `data-exam-index`. */
	exams: Exam[];
	/** Every flash card collection, in document order, indexed by its `data-set-index`. */
	cardSets: CardSet[];
	/** Every `#def` with a term, in document order. The box of the first one has the id `md-def-0`. */
	definitions: Definition[];
	/** Every line of the `#goals` checklists, in document order, indexed by its `data-goal-index`. */
	goals: Goal[];
	/** What is wrong with the custom blocks; empty when nothing is. */
	issues: BlockIssue[];
}

/** Where a `[[Page#Heading]]` link points. */
export interface NoteTarget {
	/** The page as written. */
	page: string;
	/** The text of the heading, or "" for the top of the page. */
	heading: string;
}

/** What the host page tells `attachMarkdown`, besides the self-test callbacks. */
export interface MarkdownHostOptions extends SelfTestCallbacks {
	/**
	 * The plain text of the `#codefs` block with this `data-code-index`: pass
	 * `(i) => converter.codeBlocks[i]`. Without it, the copy button copies the text as shown.
	 */
	getCode?(index: number): string | undefined;

	/**
	 * Opens the page that a `[[Page#Heading]]` link points to: convert the page, then look the
	 * heading up with `findHeading(converter.headings, target.heading)`. Links to a heading of the
	 * same page work without it.
	 */
	onOpenNote?(target: NoteTarget, link: HTMLAnchorElement): void | Promise<void>;
}

/** What a control in the generated HTML asks for: a self-test action, or one of the host's. */
export type MarkdownAction = SelfTestAction | "copy-code" | "open-note";
