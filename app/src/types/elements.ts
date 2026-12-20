/** One `#src[text](link)` reference. */
export interface Source {
	text: string;
	link: string;
}

/** Message block kinds: `#ih`/`#ib`, `#+h`/`#+b`, `#wh`/`#wb` and `#-h`/`#-b`. */
export type MessageType = "info" | "positive" | "warning" | "negative";

/** Every kind of signature block: the message blocks, and buttons (`#bh(id)`/`#bb`). */
export type SignatureType = MessageType | "button";

/** Which line of a signature block a tag starts: `…h` is the heading, `…b` a body line. */
export type SignaturePart = "heading" | "body";

/** A line prefix that starts a signature block line, such as `#ib `. */
export interface SignatureTag {
	pattern: RegExp;
	type: SignatureType;
	part: SignaturePart;
}

/** A signature block, after its consecutive lines have been merged. */
export interface Signature {
	type: SignatureType;
	/** HTML of the heading line, or null when the block has none. */
	heading: string | null;
	/** HTML of each body line. */
	bodies: string[];
	/** Element id: set by `#bh(id)` on buttons. */
	id: string | null;
}

/** Rewrites one kind of inline markdown, such as bold or links, into HTML. */
export type InlineRule = (text: string) => string;
