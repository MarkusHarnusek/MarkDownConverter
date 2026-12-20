/**
 * What a token of `#codefs` code is, which decides how the highlighter renders it.
 * Most kinds get a colored span; the last four are rendered as follows:
 * - `markup`: looks like an HTML tag, emitted unescaped
 * - `entity`: looks like an HTML entity, emitted unescaped in a span
 * - `plain`: any other token, escaped in a span
 * - `text`: characters between tokens that no token pattern matched, escaped without a span
 */
export type TokenKind =
	| "comment"
	| "hash"
	| "string"
	| "number"
	| "property"
	| "object"
	| "keyword"
	| "square-bracket"
	| "bracket"
	| "curly-bracket"
	| "dot"
	| "markup"
	| "entity"
	| "plain"
	| "text";

export interface CodeToken {
	kind: TokenKind;
	value: string;
}
