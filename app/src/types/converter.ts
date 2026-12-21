import type { DocumentMeta, MetaIssue } from "./meta.ts";
import type { BlockIssue, CardSet, Exam, Question, SelfTestHandler } from "./self-test.ts";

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
	/** What is wrong with the self-testing blocks; empty when nothing is. */
	issues: BlockIssue[];
}

/**
 * Global functions the page that shows the HTML must define: the HTML calls them from
 * inline event handlers. Declare them on `Window` to type your implementation:
 *
 * ```ts
 * declare global { interface Window extends HostGlobals {} }
 * ```
 */
export interface HostGlobals {
	/**
	 * Copies the code of the `#codefs` block that contains `button`. The block
	 * (`.markdown-formatted-code`) has a `data-code-index` attribute that indexes
	 * `MarkdownConverter.codeBlocks`. To report the result, set the text of the button's
	 * `.markdown-formatted-code-copy-label`: it is a live region, so screen readers announce it.
	 */
	copyCodeBlock(button: HTMLButtonElement): void | Promise<void>;

	/**
	 * Runs the questions, exams and flash cards. The library brings the implementation; pass
	 * callbacks to save what the reader did:
	 *
	 * ```ts
	 * window.selfTest = createSelfTest({ onExamResult: (result) => save(result) });
	 * ```
	 */
	selfTest: SelfTestHandler;
}
