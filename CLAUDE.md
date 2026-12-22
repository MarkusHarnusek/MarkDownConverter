# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

A browser Markdown → styled HTML converter with custom syntax extensions, written in TypeScript, with no runtime dependencies. Everything lives in `app/`, a Vite project. There is no linter or test suite.

- `app/src/index.ts` — the library's public entry point: `MarkdownConverter` (default and named export), the standalone functions and the types.
- `app/src/types/` — public types, no code.
- `app/src/core/` — the engines: block, line and inline parsers, the `#codefs` tokenizer and highlighter, `escapeHtml`, the keyword list and the icons. `core/math/` holds those for math: LaTeX to MathML, expressions, logic, units and chemistry, all without HTML around them. `core/diagram/` holds those for diagrams: layout, text sizes and the SVG sanitizer.
- `app/src/elements/` — one module per markdown construct: how to detect it and how to render it. Inline constructs are in `elements/inline/` (also `#badge`, `#kbd`, `#abbr`, `==highlight==` and `^[footnote]`), `#cols`, `#vs`, `#quote` and `#vocab` in `elements/layout/`, `#codefs` and what belongs to code (`#note`, `#out`, `#tabs`, `#trace`, `#bigo`) in `elements/code/`, questions, exams and flash cards in `elements/self-test/`, the structure boxes (`#def`, `#thm`, `#toc`…) in `elements/knowledge/`, formulas and figures in `elements/math/`, diagrams and charts in `elements/diagram/`. `elements/frame.ts` and `elements/svg.ts` are shared by both.
- `app/src/runtime/` — the browser code behind the generated HTML: `attachMarkdown` (`attach.ts`, the event delegation, copy buttons, note and heading links) and the self-testing elements (checking, scoring, decks, drag and drop). `attachMarkdown` and `createSelfTest` are its exports from the library. With `react/`, the only parts that use the DOM.
- `app/src/react/index.ts` — the package's `/react` entry point: `MarkdownFrame`, a scrolling frame for one document. Written with `createElement`, no JSX. React is an optional peer dependency; nothing else imports it.
- `app/src/markdown-styles.css` — all styling, including the light/dark theme variables.
- `app/index.html`, `app/src/showcase/`, `app/vite.config.ts`, `app/src/vite-env.d.ts`, `app/public/showcase/` — the showcase, a React app that uses the library from source (`MarkdownFrame`): editor and live preview with a draggable seam, contents (`onConvert`'s headings and the frame's `scrollToHeading`), the problems in the source, and an install guide (`install.mdp`) in a dialog. `showcase.mdp` is its sample document. Not part of the library. `base: "./"`, so the images in the sample are relative paths into `public/showcase/` (`showcase/circuit.svg`), never `/…`: the site runs under `/MarkDownConverter/` on GitHub Pages. Its own styles are `showcase.css`, built on the `--md-…` tokens plus the ink of the source pane.
- `app/src/assets/fonts/` — fonts (the CSS only uses League Spartan); `app/src/assets/icons/` — SVG icons used by generated HTML.

## Running / testing

From `app/`: `npm run dev` serves the showcase and opens it; `npm run typecheck` runs `tsc` (type-check only, Vite compiles); `npm run build` type-checks, then builds the showcase into `app/dist/`; `npm run build:lib` builds the package into `app/lib/` (`vite.lib.config.ts` for the JS and the copied stylesheet and font, `tsconfig.lib.json` for the `.d.ts`). The package is `@markusharnusek/markdown-converter` on GitHub Packages, published by `.github/workflows/publish.yml` on a `v*` tag that must match `version`. Its `exports` are `.`, `./react` and `./styles.css`. `.github/workflows/pages.yml` deploys the showcase to GitHub Pages on every push to `main`. Verification is manual: type Markdown into the showcase textarea and inspect the preview.

## Architecture

`convertMarkdown(md)` (`core/block-parser.ts`) is a **single-pass, line-by-line state machine**, not an AST parser. A `BlockParser` instance holds the state of one run over some lines as fields (`inCodeBlock`, `inFormattedCode`, `inCalculation`, `inTable`, lists, `pendingSources`). Each line goes through an if/else chain: the delimited blocks are checked first (`#codefs(lang)`…`#codefe`, `#cal`, ``` fences, `#src[]()`), then tables and lists, and finally `parseLine` (`core/line-parser.ts`) for signature tags, headings, blank lines and paragraphs. Adding a block type means a module in `elements/`, a state field and a branch in that chain, and flushing the state at block end and in `closeOpenBlocks`.

- The `#meta` section is the exception to the line chain: `splitMeta` (`elements/meta.ts`) takes it off the top before the `BlockParser` runs. It is returned as data, not rendered; `readMeta` reads it alone.
- Blocks that hold other markdown are the other exception. `core/block-tags.ts` is the shared way to parse them: `readBlock` takes the lines from `#name` to `#namee`, `splitSections` splits them at the tags inside, matched by full name, and code is skipped by `CodeTracker`, which must mirror what `BlockParser` treats as code. The element renders the block and converts the markdown inside with `context.renderBlocks`, a nested `BlockParser`. A new block of this kind is an entry in `BLOCKS`, a module, and an entry in `BLOCK_RENDERERS`.
- `ConversionContext` (`core/conversion-context.ts`) is shared by all parsers of one conversion: `codeBlocks`, `headings`, `questions`, `exams`, `cardSets`, `definitions`, `goals` and `issues` (`context.report(line, message)`).
- `MarkdownConverter` (`core/markdown-converter.ts`) wraps it: `convert(md, path)` calls `convertMarkdown`, then keeps its data and `currentPageIndex` for the host page.
- `parseInline` (`core/inline-parser.ts`) puts formulas aside with `protectMath` (`elements/inline/math.ts`), applies the rules in `elements/inline/` in a fixed order, then puts the formulas back: blanks first, then note links, images before links, bold before italic, inline code last. It does not escape HTML; new elements use `parseEscapedInline` for text on their tag lines.
- `#codefs` highlighting: `tokenizeLine` (`core/tokenizer.ts`) classifies each token as a `TokenKind`, and `highlightCode` (`core/highlighter.ts`) maps kinds to `markdown-code-…` classes. Escaping happens there, not when lines are accumulated. What differs per language (keywords, comments, strings, the `special` pattern colored like `#include`) is a `Language` in `core/languages.ts`, found by name or alias; an unknown name gets C, which must keep its old output. A new language is an entry there and its keywords in `core/keywords.ts`; there are no new token kinds.
- `#codefs(js, hl=2-4, file=…, start=10)`: `parseCodeOptions` reads the options; line numbers in `hl` and `#note` are the ones shown, counted from `start`. After `#codefe`, the block waits in `pendingCode`, so that the `#note(n)` lines right below it can join it; `flushCode` renders it at the next other line, in `closeContent` and in `closeOpenBlocks`. `#out` (joined to the code above it by CSS only), `#trace` and `#tabs` are entries in `BLOCKS`; `#bigo` is a single line in `parseContainer`. `#tabs` are radio buttons named per conversion (`md-tabs<n>`), so they need no runtime. Radio groups span the document, so `MarkdownFrame` makes the names unique per frame (`useId`); other ids (`md-q0`, headings…) still repeat between two documents on one page; the first code block of a tab puts its copy button next to the tab labels.
- Inside a ``` fence, a `#codefs(` line still starts a block (it is checked first), so the showcase cannot show the source of code examples in a fence.
- Inline tags (`#badge(…)`, `#kbd(…)`, `#abbr(…)`) are found by `replaceInlineTag` (`elements/inline/inline-tag.ts`), which matches nested brackets and skips inline code and HTML. Their text is written with `escapeFully`, so later rules leave it alone. They cannot report with a line: an unknown color adds `inlineIssueAttributes` (`data-source`/`data-message`), which `reportInlineErrors` finds like a formula error.
- The named colors are `COLOR_NAMES` in `core/colors.ts` and a `.markdown-color-<name>` class setting `--md-tone` (badge text, on its tint) and `--md-mark` (highlight behind the text). A new color needs both tokens in both themes, checked for 4.5:1, also for `--md-link` on the mark.
- Two passes run on the finished page, after `linkHeadings`: `numberFootnotes` numbers the footnotes, which `renderFootnotes` marked with U+E004/U+E005, and appends their list; `addAbbreviations` marks every defined term in text outside `a`, `code`, `pre`, `math`, `svg`… A line of only `#abbr` tags is handled in `parseContainer`, adds to `context.abbreviations` and renders nothing. `removeLinks` drops footnotes, so `#toc` does not number them twice; `toPlainText` also drops badges.
- Signature blocks (the `#ih/#ib`, `#+h/#+b`, `#wh/#wb`, `#-h/#-b` message blocks) take two passes, both in `elements/signature.ts`: tag lines become `SIGNATURE_START:type:part:content` marker lines in the HTML, then `groupSignatureBlocks` merges each run of markers of one type into a block. Fields are split on `:`, so a colon in the content truncates it.
- Consecutive `#src[desc](link)` lines are buffered in `pendingSources` and emitted as one collapsible group by `renderSources`.
- Imports name the `.ts` file (`allowImportingTsExtensions`), and `erasableSyntaxOnly` is on: no enums, namespaces or constructor parameter properties.

Structure boxes (`elements/knowledge/`):
- `renderBox` (`box.ts`) is the one frame they all share: icon, label, title, content. A new box is an entry in `BOX_TAGS` (`core/block-tags.ts`), in `BOX_LABELS` and in `ICONS`, and a renderer. They are drawn in the text color; the message colors keep their meaning.
- A box with text on its tag line and no end tag is only that line (`canBeLine`).
- `#toc` and `#glossary` list what may come later, so `context.defer` leaves a placeholder that `insertDeferred` fills in at the end. `[[#Heading]]` links get their target after that, in `linkHeadings`.
- What a question adds to the context while its blanks are swapped out must be cleaned in `QuestionBlanks.clearFromContext`.

Math (`$…$`, `$$`, `#plot`, `#geo`…):
- `latexToMathml` (`core/math/latex.ts`) is our own compiler for a subset of LaTeX, so there is still no runtime dependency; the browser draws the MathML. A new symbol is an entry in `latex-symbols.ts`. MathML Core has no `mathvariant` (but `normal`), `columnalign` or `menclose`: use Unicode letters and CSS classes. Accents are not marked `accent="true"`, because Chrome then draws them into the letter.
- What is wrong is thrown as a `SourceError`. `renderFramed` (`elements/frame.ts`) catches it, reports it, and shows it in place; with a `[title]` it adds the box. Inline rules do not know their line, so `renderInlineError` marks the mistake in the HTML and `reportInlineErrors` reports it at the end.
- The other elements produce LaTeX where they can (`chemistryToLatex`, `convertUnits`, the `latex` of an `Expression`). Expressions are parsed, never run as code; tables looked up by a name from the source are `Map`s, so `constructor` is not found in them.
- `PROTECTED_SOURCE` is the one pattern for what counts as an inline formula; blanks, tables (`hidePipes`) and plain text use it too. `$$` blocks are recognized by `CodeTracker`, and end at a blank line when the `$$` is missing.
- Blocks marked `isRaw` in `core/block-tags.ts` have lines that are not markdown. `#plot`, `#truth`, `#unit` and `#chem` are single lines, in `LINE_RENDERERS`.
- Figures are SVG with classes only, no colors. Series use `--md-plot-1` to `-4` and a dash pattern each: keep both, since the colors alone do not differ enough for color-blind readers.
- MathML in a message block must not contain a colon, so it is written as `&#58;`.

Diagrams (`#flow`, `#chart`, `#svg`…):
- `layoutGraph` (`core/diagram/layout.ts`) is the one automatic layout: layers, then order, then position. It knows only sizes and edges. `renderGraph` (`elements/diagram/graph.ts`) draws its result for `#flow`, `#state`, `#er` and `#class`; `#mindmap` calls it once per side.
- There is no DOM to measure text, so `measureLabel` adds up a table of letter widths of League Spartan. Its sizes must match those in the CSS (`.markdown-figure-box` and the classes used with it, in px). Labels are HTML in a `foreignObject` (`renderTextBox`).
- Every drawing gets a description in words through `renderSvg` or `renderDiagram`. `#tree` and `#timeline` are HTML lists instead.
- `sanitizeSvg` writes `#svg` again from allowlists; never pass its source through. It renames ids, so that drawings do not clash. When adding an element or attribute, check that it cannot load, link, run or animate anything.
- `#fig` holds markdown, so it is not a raw block.

Self-testing (`#q`, `#exam`, `#cards`, `{{blank}}`):
- The right answers are in data attributes that `elements/self-test/answers.ts` writes and `runtime/parts.ts` reads: change them together. The runtime knows nothing else, so it survives any re-render.
- Every control names its action in a `data-md-<event>` attribute, written with `onAction` / `renderButton` (`elements/self-test/action.ts`); `attachMarkdown` listens for `ACTION_EVENTS` on the container and runs every marked element from the target up, as inline handlers bubbled. A new action goes in `SelfTestAction` and in the table in `runtime/self-test.ts`; the type checker finds what is missing. A new event goes in `ACTION_EVENTS`. The runtime finds buttons by `button[data-md-click="…"]`.
- Blanks in a question become text fields: `QuestionBlanks` swaps them for private use characters before the markdown rules run, and back afterwards.
- Mixed answers (`#match`, `#order`) use `shuffleSeeded`, so the same markdown always gives the same HTML.
- Motion: CSS transitions with the `--md-duration…` and `--md-ease` tokens; where CSS cannot do it, `runtime/motion.ts` animates with the same tokens, read from the element being animated (the tokens are on `.markdown-body`, not `<html>`). Both are instant with reduced motion.
- Never `scrollIntoView`: it scrolls every scrolling ancestor, so the host's page would move along with a frame. `scrollToTop` (`motion.ts`) scrolls only the nearest scrolling ancestor, keeping `scroll-margin-top`; `scrollToHeading` (exported, and on `MarkdownFrame`'s ref) and heading links use it.

Details that span files:
- **No globals, no inline handlers.** The host calls `attachMarkdown(container, options)` once (typed by `MarkdownHostOptions`); `MarkdownFrame` does it on mount and reads its latest props through a ref. Besides the self-test actions it handles `copy-code` (the `#codefs` copy button: `options.getCode(data-code-index)`, which is why the conversion stores plain text in `codeBlocks`; without it, the text as shown) and `open-note` (`[[Page]]` links: `options.onOpenNote({ page, heading }, link)`). A click on a `#…` link whose target is in the container scrolls there without touching the address. Source groups are native `<details>` and need no script.
- Icons are inline SVG strings in the `ICONS` map in `core/icons.ts` (`stroke="currentColor"`, so they follow the theme). They mirror the files in `assets/icons/`; the showcase uses copies of three of them in `public/showcase/` as demo images.
- Every conversion is wrapped in `<div class="markdown-body">`. The CSS is scoped to it, and so are the `--md-…` design tokens: they are set on `.markdown-body, .markdown-theme`, a class hosts add to use them (the showcase's `<html>`, `MarkdownFrame`'s element). Every token rule, including the media queries, uses that selector pair. `.markdown-frame` is the frame's scroll box. Use the tokens instead of literal sizes, spacing or colors; text colors are chosen for at least 4.5:1 contrast.
- Empty Markdown lines intentionally render as `<br>`. A `<br>` is always exactly one line of body text tall: browsers ignore `height` and `display` on it, so it can't be resized, and the CSS spacing is built around it. Blocks have no outer margins of their own: all vertical spacing comes from the "Vertical rhythm" section of `markdown-styles.css` (`--md-gap`, `--md-gap-heading`, `--md-blank-line`). A new block type needs no margin, but it does need `margin: 0` if its element has a browser-default margin (`<pre>`, `<h1>`…).
- Constructor takes `flatStructure` (page paths) and optional `contentStructure` (`PageNode[]`); `convert`'s `path` is looked up in `flatStructure` to set `currentPageIndex`. The showcase does not use the class: `MarkdownFrame` calls `convertMarkdown`.
- Dark mode is a `dark-mode` class on `<html>` (persisted in `localStorage["theme"]` by the showcase), or `data-md-theme="dark"`/`"light"` on an element around the output, which wins. It is one rule after the light tokens, as specific as they are (`:where` and `:not(:where(…))` add nothing). `MarkdownFrame`'s `theme` prop sets the attribute; `system` is resolved in JS with `matchMedia`, so the CSS has no third copy of the dark tokens.
- Class names in generated HTML are prefixed `markdown-…` and must stay in sync between the element modules and the CSS.
- Some v1 quirks are kept on purpose, marked "Kept from v1" in `core/block-parser.ts`. Fixing one changes the output.

## Docs

`README.md` is a short overview: logo, highlights (one screenshot per row), why use it, a table of what it can do, quick start. Keep it compact; details go in `docs/`.

- `docs/syntax.md` documents the custom syntax (meta, code, tags and layout, knowledge structure, math, diagrams, self-testing). Update it when adding or changing syntax, and the table in the README when adding a whole kind of element.
- `docs/usage.md` documents the library: installing, `MarkdownFrame`, `attachMarkdown`, themes, callbacks.
- `assets/` (repo root, not `app/src/assets/`) holds `logo.svg` and the README's `screenshots/`, rendered dark at 680 px wide, 2× scale. The showcase's favicon, `app/public/favicon.svg`, is the logo's mark without the text.

## Rules regarding versioning (git)

**NEVER commit for the user even if explicitly told to do so.**
Since we are working on embedded systems here, it is crucial to have proper human review before a change is committed.

For every prompt the user sends, add a recommended commit message at the end.

Do not attribute yourself.