/**
 * The data of a file's `#meta` section. Values are plain text as written in the file, not
 * HTML: escape them before putting them into a page. A field is absent when the file does not
 * set it, or sets it to an invalid value.
 */
export interface DocumentMeta {
	/** Required in `.mdp` files. */
	title?: string;
	/** Required in `.mdp` files. */
	subject?: string;
	topic?: string;
	description?: string;
	/** Empty when the file has no tags. */
	tags: string[];
	author?: string;
	/** Language code, such as `en`. */
	language?: string;
	/** `YYYY-MM-DD` */
	created?: string;
	/** `YYYY-MM-DD` */
	updated?: string;
	/** `YYYY-MM-DD` */
	exam?: string;
	/** 1 to 5. */
	difficulty?: number;
	/** Fields that are not listed above, by name. */
	extra: Record<string, string>;
}

/** Something wrong with a `#meta` section. It never stops the conversion. */
export interface MetaIssue {
	/** The field concerned, or null when the issue is not about one field. */
	field: string | null;
	message: string;
}

/** What reading a file's meta section produces. */
export interface MetaResult {
	/** Null when the file does not start with a complete `#meta` section. */
	meta: DocumentMeta | null;
	issues: MetaIssue[];
}
