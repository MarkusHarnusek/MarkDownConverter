/**
 * Markdown to styled HTML, with custom syntax extensions (see README.md). Style the output
 * with markdown-styles.css.
 *
 * The page that shows the HTML must define the global functions described by HostGlobals:
 * the HTML calls them from inline handlers.
 */
export { MarkdownConverter, MarkdownConverter as default } from "./core/markdown-converter.ts";
export { convertMarkdown } from "./core/block-parser.ts";
export { readMeta } from "./elements/meta.ts";
export { createSelfTest } from "./runtime/self-test.ts";
export { matchesAnswer } from "./core/answer.ts";
export { findHeading } from "./core/headings.ts";
export { parseInline } from "./core/inline-parser.ts";
export { highlightCode, highlightLine } from "./core/highlighter.ts";
export { tokenizeLine } from "./core/tokenizer.ts";
export { escapeHtml } from "./core/escape.ts";
export type * from "./types/index.ts";
