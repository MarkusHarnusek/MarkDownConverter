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
	/** The HTML. */
	html: string;
	/** Plain text of each `#codefs` block, indexed by the block's `data-code-index`. */
	codeBlocks: string[];
	/** Number of headings. They get the ids 0, 1, 2… in document order. */
	headingCount: number;
}

/**
 * Global functions the page that shows the HTML must define: the HTML calls them from
 * inline `onclick` handlers. Declare them on `Window` to type your implementation:
 *
 * ```ts
 * declare global { interface Window extends HostGlobals {} }
 * ```
 */
export interface HostGlobals {
	/**
	 * Copies the code of the `#codefs` block that contains `button`. The block's
	 * `data-code-index` attribute indexes `MarkdownConverter.codeBlocks`.
	 */
	copyCodeBlock(button: HTMLButtonElement): void | Promise<void>;
	/** Toggles the `expanded` class on the sources block with this id. */
	toggleSources(id: string): void;
}
