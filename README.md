# MarkDown Converter

## What is the MarkDown Converter?
The MarkDown Converter is a web-based tool designed to convert Markdown files into styled HTML documents. It simplifies the process of transforming plain text Markdown into visually appealing web pages. All regular MarkDown Signature are implemented alongside custom signatures.

## Custom Features

- **Image Scaling**: Set an image's size in pixels with `![Alt](url)(<width>)` or `![Alt](url)(<width>x<height>)`. This extends the standard Markdown image syntax.

- **Message Blocks**: Highlight and categorize important information with structured message blocks, consisting of headers and body tags. The following block types are available:
  - **Info Block**: Use `#ih` for the header and `#ib` for the body to provide additional information.
  - **Positive Block**: Use `#+h` for the header and `#+b` for the body to emphasize positive actions or recommendations (e.g., Do's).
  - **Warning Block**: Use `#wh` for the header and `#wb` for the body to draw attention to critical warnings.
  - **Negative Block**: Use `#-h` for the header and `#-b` for the body to highlight negative actions or cautions (e.g., Don'ts).

- **Calculations**: Wrap calculations in `#cal` tags to create custom-styled calculation elements.

- **Enhanced Code Blocks**: Create visually appealing code blocks with line numbers, syntax highlighting, and a copy-to-clipboard button. Simply enclose your code with `#codefs(<programming-language>)` and `#codefe` tags.
- **Source Element**: Link sources easily with the `#src[<Source Description>](<Link>)`. Multiple source elements in sequence will be joined as a group of sources, which opens and closes like a native disclosure (`<details>`).
- **Knowledge Structure**: Boxes for definitions, theorems, examples, summaries and more, a table of contents, a glossary, and links between notes. See [Knowledge Structure](#knowledge-structure).
- **Self-Testing**: Flash card collections, questions with hints and solutions, and exams without a time limit that score themselves. See [Self-Testing](#self-testing).

## The `.mdp` File Format
Files meant to be displayed use the `.mdp` extension. They are plain UTF-8 text: Markdown plus this project's custom syntax.

Every `.mdp` file starts with a meta section between `#meta` and `#metae`, with at least a `title` and a `subject`. It holds data about the file, and is not part of the output. See [Meta Section](#meta-section).

A complete example, `derivatives.mdp`:

```text
#meta
title: Derivatives
subject: Math
#metae

# Derivatives

A derivative is the **rate of change** of a function.

#ih Power rule
#ib The derivative of x^n is n * x^(n-1).

#cal
f(x) = x^3
f'(x) = 3x^2
#cal

#src[Derivative on Wikipedia](https://en.wikipedia.org/wiki/Derivative)
```

## Meta Section

The section must start on the first line of the file. Each line is `name: value`, split at the first colon, so a value may contain colons.

| Field | Required | Value |
| --- | --- | --- |
| `title` | yes | text |
| `subject` | yes | text |
| `topic` | no | text |
| `description` | no | text |
| `tags` | no | comma-separated list |
| `author` | no | text |
| `language` | no | language code, such as `en` |
| `created`, `updated` | no | `YYYY-MM-DD` |
| `exam` | no | `YYYY-MM-DD` |
| `difficulty` | no | 1 to 5 |

One blank line after `#metae` belongs to the section, so it adds no space at the top of the output. Plain `.md` files need no meta section.

`convertMarkdown` returns the data as `meta` (a `DocumentMeta`, or `null` without a section) and any problems as `metaIssues`; `MarkdownConverter` keeps both under the same names after `convert`. To read the data without converting, for example to list many files, use `readMeta`:

```typescript
import { readMeta } from "./app/src/index.ts";

const { meta, issues } = readMeta(markdown);
```

- Fields that are not in the table are kept as text in `meta.extra`.
- A missing required field, an invalid value, a repeated field or a line without a colon is reported as an issue, and never fails the conversion. An invalid value is left out of `meta`.
- A section without `#metae` is reported too, and its lines are converted like any other text.
- Values are plain text, not HTML: escape them (`escapeHtml`) before putting them into a page.

## Knowledge Structure

Elements that give notes a clear structure. They all share one box with an icon, what it is, and an optional `[title]`. The showcase has an example of every element.

```text
#key Keep interrupt handlers short.

#def[Interrupt] A signal that makes the processor run a handler.
Typical sources:
- A timer that overflows
- A pin that changes
#defe
```

With text on its line, a box is that one line. When more lines belong to it, it ends with its name plus `e`: `#key` … `#keye`. The lines may hold any Markdown, also other boxes and questions, but not another box of the same kind. HTML on a tag line is shown as text.

| Tag | Box |
| --- | --- |
| `#def[Term] meaning` | Definition. The term is required |
| `#fold[Title]` | Collapsible section, closed until the reader opens it |
| `#key` | Key takeaway |
| `#thm`, `#lemma` | Theorem and lemma, each numbered automatically |
| `#proof` | Proof. Names the theorem or lemma above it, unless it has a title |
| `#ex` | Worked example, with optional `#step title` and `#solution` parts |
| `#mistake wrong :: right` | Common mistake, both versions side by side |
| `#mnemonic` | Memory aid |
| `#tldr` | Summary |
| `#goals` | Learning goals: a checklist, one goal per line. `[x]` starts checked |
| `#prereq` | What to know first |
| `#toc` | Table of contents. `#toc(3)` stops at heading level 3, `#toc(2-3)` lists only levels 2 and 3 |
| `#glossary` | Every `#def` of the document in alphabetical order, with the text on its tag line |

`#toc` and `#glossary` are single lines without an end tag. They also list what comes after them.

Longer versions of a mistake go below `#wrong` and `#right`, and the reason below `#explain`:

```text
#mistake[Waiting for a flag]
#wrong
The flag is a normal variable.
#right
The flag is `volatile`.
#explain The compiler may read a normal variable only once.
#mistakee
```

### Links Between Notes

| Syntax | Links to |
| --- | --- |
| `[[Page]]` | Another note |
| `[[Page#Heading]]` | A heading in another note |
| `[[#Heading]]` | A heading in the same document |
| `[text]([[Page#Heading]])` | Any of these, with another text |

Headings are found by their text; case and formatting make no difference. If several have the same text, the first one counts. A link to a heading that is not in the document is listed in `issues`.

Only your page knows where the other notes are, so it has to open them. It defines `openNote`:

```typescript
import MarkdownConverter, { findHeading } from "./app/src/index.ts";

window.openNote = async (link) => {
    const { notePage, noteHeading } = link.dataset; // as written in the link
    await showPage(notePage);                       // your function: converts and shows the page
    if (noteHeading) {
        const heading = findHeading(converter.headings, noteHeading);
        if (heading) document.getElementById(String(heading.id))?.scrollIntoView();
    }
};
```

To save checked goals, pass `onGoalChecked` to `createSelfTest` (see [Connecting the Page](#connecting-the-page)). To restore them, set `checked` on the checkboxes after converting: their `data-goal-index` indexes `goals`.

The content is also returned as data: `headings`, `definitions` and `goals`, both by `convertMarkdown` and on `MarkdownConverter` after `convert`.

## Self-Testing

Questions, exams and flash cards for testing yourself inside a note. The answers are part of the HTML, so this is for learning, not for graded exams. The showcase has an example of every element.

A tag starts its line, and a block ends with its name plus `e`: `#q` … `#qe`, `#exam` … `#exame`, `#cards` … `#cardse`. HTML on a tag line is shown as text; the lines below it are normal Markdown. Tags inside code are text.

### Flash Cards

```text
#cards[Microcontroller basics]
#card Which memory keeps the program without power? :: Flash

#card What is the difference between polling and an interrupt?
#back
- **Polling**: the program keeps asking.
- **Interrupt**: the hardware reports it.
#cardse
```

The `::` between front and back needs a space on each side, so `std::move` stays whole. A side with several lines goes above and below `#back`, and may hold any Markdown. The title is optional.

The reader turns each card, and rates it as known or to repeat later; after the last card they can repeat the ones they did not know. A deck can be shuffled, and learned from back to front. With the focus in the deck, the left and right arrow keys move between cards.

Outside a collection, `#card front :: back` makes a card of its own, and consecutive ones form a deck.

### Questions

```text
#q(2p) How large is the series resistor for 1.3 V at 10 mA?
#input(130±1) Ω
#hint Use Ohm's law.
#explain R = 1.3 V / 0.01 A
#qe
```

The points are optional (1 if left out). After the text of the question comes any Markdown, then the tags for its answer:

| Tag | Answer |
| --- | --- |
| `#a answer` | Shown on request, or graded by the reader in an exam |
| `{{answer}}` | A blank to fill in, anywhere in the question, also in tables and code blocks |
| `#mc` | Options below it: `[x] right`, `[ ] wrong`. Several right ones, or `#mc(multiple)`, give checkboxes |
| `#tf(true) statement` | True or false. One line per statement |
| `#input(answer) unit` | A typed answer. The unit is optional |
| `#match` | Pairs below it: `term :: definition`. `:: definition` alone fits no term |
| `#order` | Steps below it in the right order, one per line. The reader gets them mixed |
| `#label(image) alt text` | Positions below it, in percent from the left and top: `(25, 40) name` |

And for help and feedback, each with its text on the line and any Markdown below it:

| Tag | Shows |
| --- | --- |
| `#hint` | A hint. Several open one after the other |
| `#explain` | An explanation after answering |
| `#solution` | A worked solution to open. `#step title` lines split it into steps that open one after the other |

- **Typed answers** (`{{…}}`, `#input` and `#label`) accept alternatives, separated by `;`: `{{color; colour}}`. Numbers can have a tolerance, written `42±0.5`, `42+-0.5` or `42±5%`, and a decimal comma counts as a point. Text ignores case; in code blocks, case counts.
- **Several answers** in one question are allowed, and count equally. Partly right answers get part of the points; in `#mc`, each wrong choice cancels a right one.
- **Blanks in normal text**, outside questions, show their answer on a click.
- Braces inside a blank are not possible, so `{{1, 2}, {3, 4}}` in C code is not one. Write `{{0}}` as `{ {0} }` in the code of a question.

### Exams

```text
#exam[Embedded systems: midterm](pass 60%, paged)
Any Markdown, for example instructions.

#q(1p) In C, `0x1F` is {{31}} in decimal.
#qe

#q(2p) Why should a program debounce a button?
#a The contacts bounce, so one press looks like several.
#qe
#exame
```

An exam scores its questions together, without a time limit. Answers, explanations and solutions stay hidden until it is finished, and the reader grades open answers (`#a`) themselves, next to the sample. They can then retry only what was not fully right, or start over.

Both options are optional: `pass` sets the percentage needed to pass (50% if left out), and `paged` shows one question at a time.

### Connecting the Page

Checking and scoring needs one global function, which the library makes:

```typescript
import MarkdownConverter, { createSelfTest } from "./app/src/index.ts";

window.selfTest = createSelfTest({
    onAnswer: (result) => save(result),     // a question outside an exam was checked
    onExamResult: (result) => save(result), // an exam was finished, or an open answer graded
    onCardRated: (result) => save(result),  // a flash card was rated
    onGoalChecked: (result) => save(result), // a learning goal was checked or unchecked
});
```

Set it once: it works for every later conversion. The callbacks are optional, and nothing is saved without them. Converting again starts all questions and decks fresh.

The content is also returned as data: `convertMarkdown` returns `questions`, `exams` and `cardSets`, and `MarkdownConverter` keeps them under the same names after `convert`. The results refer to them by index. Cards and prompts are Markdown, not HTML.

Mistakes in the source, such as a missing end tag or a question without a right option, are listed in `issues` with their line, and never fail the conversion.

## How to Import and Use
The converter is written in TypeScript and lives in `app/`. Use it from source with a bundler that compiles TypeScript, such as Vite:

1. Clone the repository to your local machine.
2. Include the stylesheet in the `.html` file:
    ```html
    <link rel="stylesheet" href="./app/src/markdown-styles.css"/>
    ```
3. Import `MarkdownConverter` in your script:
    ```typescript
    import MarkdownConverter from "./app/src/index.ts";
    ```
4. Convert Markdown to HTML:
   ```typescript
   const converter = new MarkdownConverter([]);
   const htmlContent = converter.convert(`# Hello World!`, "");
   document.body.innerHTML = htmlContent;
   ```
5. Define the global functions the generated HTML calls. `app/src/main.ts` shows all of them:
    - `copyCodeBlock(button)`, for the copy button of code blocks. Its block's `data-code-index` indexes `converter.codeBlocks`, and you can report the result in the button's `.markdown-formatted-code-copy-label`.
    - `selfTest`, for questions, exams, flash cards and learning goals: `window.selfTest = createSelfTest()`. See [Connecting the Page](#connecting-the-page).
    - `openNote(link)`, for links to other notes. See [Links Between Notes](#links-between-notes).

The output is wrapped in `<div class="markdown-body">`, and the stylesheet only styles what is inside it. Colors, type sizes and spacing are `--md-…` custom properties on `:root`: override them to theme the output, or use them in your own page (for example `background: var(--md-bg)`).

To see every feature, run `npm install` and then `npm run dev` in `app/`: it opens the showcase, an editor with a live preview.

Note that empty lines will be display as a `<br>` in the html to enhance spacing flexibility. Spacing is consistent: one empty line between two blocks is one line of text, two empty lines are two lines, and blocks with no empty line between them are a small fixed gap apart. A heading has extra space above it and stays close to what it introduces. Consecutive lines of text stay together, like the lines of one paragraph.

## Q&A

**Q: Can I use custom fonts?**
A: Yes, you can add your own fonts to the `assets/fonts` directory and update the CSS file to incorporate them into your project.

**Q: Does it support images?**
A: Yes, the converter fully supports images. Simply include them in your Markdown, and they will be rendered seamlessly in the HTML output.

**Q: Are themes supported?**
A: Yes, the Markdown Converter comes with built-in support for both dark and light themes: add the `dark-mode` class to `<html>` for the dark theme. Every color, size and spacing value is a documented `--md-…` CSS variable in `markdown-styles.css`, so you can customize the themes to suit your needs.

**Q: Can it load Markdown files?**
A: Yes. The `loadMarkdown(path)` method fetches a `.md` or `.mdp` file and returns its text, which you then pass to `convert`. It returns `""` if the server responds with an error.

```typescript
const markdown = await converter.loadMarkdown("notes/derivatives.mdp");
document.body.innerHTML = converter.convert(markdown, "notes/derivatives.mdp");
```

## Usage and Licensing

The Markdown Converter is a powerful tool to streamline your Markdown-to-HTML workflows. While using this tool, please ensure compliance with the [CC BY 4.0 License](./LICENSE) by providing proper attribution as required.

## Feedback and Contributions

I value your feedback and contributions to improve the Markdown Converter! If you encounter any issues, have suggestions, or want to request new features, please feel free to open an issue in the repository. Contributions are also welcome—whether it's fixing bugs, adding new features, or improving documentation.

## Credits

### Co-Authoring

Some style aspects have been co-developed by [7XDev](https://github.com/7XDev)
