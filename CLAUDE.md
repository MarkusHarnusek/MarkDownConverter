# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

A dependency-free, browser-only Markdown → styled HTML converter with custom syntax extensions. There is no build step, package.json, linter, or test suite.

- `src/markdown-converter.js` — the whole converter: one ES-module `MarkdownConverter` class (default export).
- `src/markdown-styles.css` — all styling, including the light/dark theme variables.
- `markdown-converter-showcase.html` — live demo (editor + preview) and the only way to exercise changes.
- `app/src/assets/fonts/` — fonts (Montserrat, Roboto, League Spartan); `app/src/assets/icons/` — SVG icons used by generated HTML.

## Running / testing

Serve the repo root over HTTP and open `markdown-converter-showcase.html` (ES modules and `fetch` don't work from `file://`). The VS Code Live Server config uses port 5501 (`.vscode/settings.json`). Verification is manual: type Markdown into the showcase textarea and inspect the preview.

## Architecture

`convert(md, path)` is a **single-pass, line-by-line state machine**, not an AST parser. It splits input on `\n` and keeps boolean/accumulator state for the current block (`inCodeBlock`, `inFormattedCode`, `inCalculation`, `inTable`, lists, `pendingSources`). Each line is handled by an if/else chain: custom block delimiters are checked first (`#codefs(lang)`…`#codefe`, `#cal`), then tables, lists, and finally `parseLine` for headings/paragraphs. Adding a new block type means adding a state variable and a branch in that chain, and flushing the state at block end and at end of input.

Supporting methods:
- `parseInline` — inline formatting (bold, italic, links, images with the `![Alt](url)(scale)` extension).
- `colorFormatCode` — hand-rolled syntax highlighter for `#codefs` blocks (escaping happens here, not at accumulation time).
- `processSignatureBlocks` / `generateSignatureHTML` — turn `#ih/#ib`, `#+h/#+b`, `#wh/#wb`, `#-h/#-b` header/body tags into info/positive/warning/negative message blocks.
- `generateSourcesHTML` — consecutive `#src[desc](link)` lines are buffered in `pendingSources` and emitted as one collapsible group.
- Table helpers: `isTableRow`, `isTableSeparator`, `extractTableHeaders`, `parseTableRow`.

Details that span files:
- **Global functions required from the host page** (not defined in the module): `copyCodeBlock(button)` and `toggleSources(id)`. Generated HTML uses inline `onclick=` handlers that call them. The showcase defines both. `copyCodeBlock` looks up the raw code via `converter.codeBlocks[data-code-index]`, which is why `convert` stores plain text in `this.codeBlocks` and resets it on every call.
- Generated HTML references icons through the module-level `ICONS` map, built with `new URL("./assets/icons/…", import.meta.url)`: paths resolve relative to the module (not the page), and Vite fingerprints or inlines them at build time.
- Empty Markdown lines intentionally render as `<br>`.
- Constructor takes `flatStructure` (page paths) and optional `contentStructure`; `convert`'s `path` is looked up in `flatStructure` for prev/next navigation. The showcase passes empty arrays and `""`.
- Dark mode is a `dark-mode` class on `<html>` (`:root.dark-mode` overrides in the CSS), persisted in `localStorage["theme"]` by the host page.
- Class names in generated HTML are prefixed `markdown-…` and must stay in sync between the JS and CSS.

## Docs

`README.md` documents the custom syntax (image scaling, message blocks, `#cal`, `#codefs/#codefe`, `#src[]()`). Update it when adding or changing syntax. Its import example uses stale paths (`./scripts/md-converter.js`, `./styles/…`). The real files are in `src/`, named `markdown-converter.js` and `markdown-styles.css`.

## Rules regarding versioning (git)

**NEVER commit for the user even if explicitly told to do so.**
Since we are working on embedded systems here, it is crucial to have proper human review before a change is committed.

For every prompt the user sends, add a recommended commit message at the end.

Do not attribute yourself.