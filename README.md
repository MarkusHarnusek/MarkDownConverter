<p align="center">
  <img src="assets/logo.svg" alt="MarkDown Converter" width="455">
</p>

<p align="center">
  Markdown for notes that teach: formulas, diagrams, quizzes and flash cards,<br>
  written as plain text and turned into styled HTML.
</p>

<p align="center">
  <a target="_blank" href="https://markusharnusek.github.io/MarkDownConverter/"><b>Showcase</b></a>
  ·
  <a href="docs/syntax.md">Syntax</a>
  ·
  <a href="docs/usage.md">Usage</a>
</p>

## What is it?

A TypeScript library that converts Markdown into a styled, interactive HTML page. On top of regular Markdown, `.mdp` files have their own syntax for what study notes and technical docs need: highlighted code with notes and output, LaTeX math, flowcharts and charts, definition and theorem boxes, and self-tests that score themselves. It comes with a React component, `MarkdownFrame`, that shows one document with every control working.

## Highlights

**Code**: file names, highlighted lines, notes, output and complexity badges

<img src="assets/screenshots/code.png" alt="A C code block with a file name, highlighted lines, a note on a line and complexity badges" width="680">

**Math**: LaTeX formulas with legends, and derivations step by step

<img src="assets/screenshots/math.png" alt="A formula with a legend of its symbols, and a derivation with a reason per step" width="680">

**Graphs**: functions plotted from one line of text

<img src="assets/screenshots/plot.png" alt="A graph of sin(x) and its cubic approximation" width="680">

**Diagrams**: flowcharts, state machines, sequences, mind maps and more, laid out for you

<img src="assets/screenshots/flow.png" alt="A flowchart for reading a button" width="680">

**Questions**: choice, typed answers, matching and ordering, with hints and solutions

<img src="assets/screenshots/quiz.png" alt="A multiple choice question, answered and scored 2 of 2 points" width="680">

**Flash cards**: turn, rate, shuffle and repeat what you did not know

<img src="assets/screenshots/cards.png" alt="A deck of flash cards showing its first card" width="680">

Each of these is a few lines of text. The graph above, for example:

```text
#plot[Sine and its approximation](f(x) = sin(x), g(x) = x - x^3/6, -2pi..2pi, -3..3)
```

## Why use it?

- **Everything lives in the text.** Formulas, diagrams, charts and quizzes are written in the note itself, so there are no exported images to keep in sync, and diffs stay readable.
- **No runtime dependencies.** Its own LaTeX to MathML compiler, diagram layout and chart renderer: no KaTeX, Mermaid or chart library to load. The output is static HTML and inline SVG.
- **Interactive without scripts in the HTML.** One call to `attachMarkdown` handles copy buttons, links between notes and every self-test, and callbacks tell your app what the reader answered.
- **Forgiving.** A mistake in the source is shown in place and reported with its line, and never stops the conversion.
- **Fits your design.** Light and dark themes, every color, size and spacing value a `--md-…` CSS variable, text contrast of at least 4.5:1, and diagrams described for screen readers.

## What it can do

| | |
| --- | --- |
| **Code** | `#codefs(lang)` blocks for 10+ languages, with notes on lines, program output, tabs per language, variable traces and Big-O badges |
| **Layout** | Message blocks, badges, highlights, key caps, footnotes, columns, comparisons, quotes and vocabulary tables |
| **Knowledge** | Definitions, theorems and proofs, worked examples, common mistakes, a table of contents, a glossary and `[[links]]` between notes |
| **Math** | Inline and block LaTeX, derivations, matrices, function graphs, geometry, number lines, truth tables, unit conversions and chemical equations |
| **Diagrams** | Flowcharts, state machines, data models, class and sequence diagrams, cycles, charts, trees, mind maps, timelines, Venn diagrams and figures |
| **Self-testing** | Questions of eight kinds, blanks in any text, exams that score themselves, and flash card decks |

The full reference is in [Syntax](docs/syntax.md).

## Quick start

The package is `@markusharnusek/markdown-converter` on GitHub Packages, which needs a token with `read:packages` even to install (see [Installing](docs/usage.md#installing)):

```sh
npm install @markusharnusek/markdown-converter
```

```tsx
import "@markusharnusek/markdown-converter/styles.css";
import { MarkdownFrame } from "@markusharnusek/markdown-converter/react";

<MarkdownFrame src="/notes/derivatives.mdp" theme="system" />
```

Without React, `convertMarkdown` returns the HTML and `attachMarkdown` makes its controls work. See [Usage](docs/usage.md).

## Development

In `app/`, run `npm install`, then `npm run dev` to open the showcase, an editor with a live preview of `showcase.mdp`. It is deployed to GitHub Pages on every push to `main`.

To publish a new version, raise `version` in `app/package.json` and push a tag with the same version: `git tag v0.2.0 && git push origin v0.2.0`. `npm run build:lib` builds the package locally into `app/lib/`.

Issues, ideas and pull requests are welcome.

## License

[CC BY 4.0](./LICENSE): use it freely, with attribution. Some style aspects were co-developed by [7XDev](https://github.com/7XDev).
