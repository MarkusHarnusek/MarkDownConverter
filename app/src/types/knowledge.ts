/** One heading of the page. */
export interface Heading {
	/** Its position in the document, counted from 0, which is also the `id` of its element. */
	id: number;
	/** 1 to 6. */
	level: number;
	/** Plain text: without markdown, and not escaped. */
	text: string;
}

/** One `#def[term] meaning`, as markdown. */
export interface Definition {
	term: string;
	/** The text on the tag's line; empty when the meaning only starts below it. */
	meaning: string;
}

/** One line of a `#goals` checklist. */
export interface Goal {
	/** Markdown. */
	text: string;
	/** Whether the source has it checked, with `[x]`. */
	checked: boolean;
}

/** The reader checked or unchecked a learning goal. */
export interface GoalResult {
	/** Index in `MarkdownConverter.goals`. */
	goalIndex: number;
	checked: boolean;
}
