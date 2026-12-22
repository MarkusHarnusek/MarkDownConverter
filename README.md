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

- **Enhanced Code Blocks**: Create visually appealing code blocks with line numbers, syntax highlighting, and a copy-to-clipboard button. Simply enclose your code with `#codefs(<programming-language>)` and `#codefe` tags. Highlighted lines, file names, notes on lines, program output, tabs, traces and complexity badges are described in [Code](#code).
- **Source Element**: Link sources easily with the `#src[<Source Description>](<Link>)`. Multiple source elements in sequence will be joined as a group of sources, which opens and closes like a native disclosure (`<details>`).
- **Tags and Layout**: Colored badges, highlights, key caps, footnotes, abbreviations, columns, comparisons, quotations and vocabulary tables. See [Tags and Layout](#tags-and-layout).
- **Knowledge Structure**: Boxes for definitions, theorems, examples, summaries and more, a table of contents, a glossary, and links between notes. See [Knowledge Structure](#knowledge-structure).
- **Math**: Formulas in LaTeX, derivations, matrices, function graphs, geometry, truth tables, unit conversions and chemical equations. See [Math](#math).
- **Diagrams**: Flowcharts, state machines, data models, class and sequence diagrams, mind maps, charts and more, written as text. See [Diagrams](#diagrams).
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

## Code

`#codefs(language)` … `#codefe` highlights the code by language: C and C++ (`c`, `cpp`), Python (`python`, `py`), JavaScript and TypeScript (`js`, `ts`), Java, C# (`csharp`, `cs`), Go, Rust (`rust`, `rs`), SQL (`sql`, also `mysql`, `postgres`…) and Bash (`bash`, `sh`, `shell`). Each has its own keywords, comments (`#` in Python and Bash, `--` in SQL) and strings. Any other language is highlighted like C, and `#codefs(lang)` without options works as before.

Options follow the language, separated by commas:

| Option | Effect |
| --- | --- |
| `hl=2-4, 7` | Highlights lines 2 to 4 and 7. Ranges and numbers, separated by commas or spaces |
| `file=main.ts` | Shows the file name in the header. Without a language, the extension is the language |
| `start=10` | Number of the first line (1 if left out) |

Line numbers, in `hl` and in `#note`, are always the numbers shown, so they count from `start`.

These go right below the `#codefe` of the code they belong to:

```text
#note(3) The loop runs once per item.
#out
6
#oute
```

- **`#note(line) text`**: explains a line. Its number appears at the end of the line, and the notes are listed below the code. The text may hold inline Markdown.
- **`#out`**: what the program prints, as written, joined to the code above it. A single line needs no end tag: `#out Hello, World!`. Without one, it also ends at a blank line.

And these stand on their own:

```text
#tabs
(a #codefs block per language, each followed by its #out if any)
#tabse

#trace[Summing 1 to 3]
2: sum = 0
3: i = 1, sum = 1
3: i = 2, sum = 3
#tracee

#bigo(O(n log n), O(n)) Merge sort
#bigo(best = O(n), worst = O(n^2))
```

- **`#tabs`**: the same code in several languages. Every `#codefs` block between `#tabs` and `#tabse` is a tab, named after its file or language, and what follows it, such as `#out`, is part of that tab. The tabs are radio buttons: they need no script.
- **`#trace`**: the values of variables step by step, one step per line: `name = value`, separated by commas, optionally after the line of the code (`3:`). It becomes a table with a column per variable; a value a step sets is bold, one it keeps is gray. An optional `[title]` puts it in a box.
- **`#bigo(…)`**: badges for complexity: the first is the time, the second the space, or each is named (`worst = O(n^2)`). They are formulas: `log`, `ln`, `lg` and `sqrt(…)` are recognized, and `$…$` works too. Text after the brackets follows the badges.

## Tags and Layout

These work anywhere in a line of text, also in headings and list items:

| Syntax | Result |
| --- | --- |
| `#badge(exam-relevant)`, `#badge(exam-relevant, red)` | A colored tag. With more than one argument, the last is the color |
| `==text==`, `==text=={green}` | Highlighted text |
| `#kbd(Ctrl+Shift+P)` | Key caps, one per key. `#kbd(Ctrl++)` is Ctrl and the plus key |
| `^[text]` | A footnote: its number shows the text when pointed at or focused, and links to the list of footnotes at the end of the page. The text may hold inline Markdown and links |
| `#abbr(CPU, Central Processing Unit)` | An abbreviation with its meaning as a tooltip |

- **Colors**: `gray`, `red`, `orange`, `yellow`, `green`, `blue`, `purple` and `pink`, the same for badges and highlights. Each is a pair of `--md-color-…` and `--md-mark-…` tokens for both themes, with at least 4.5:1 text contrast. A badge is gray and a highlight yellow when no color is given; an unknown name gets the same default and is reported. Custom colors such as `#ff0000` are not accepted, because their contrast cannot be guaranteed.
- **Abbreviations**: a line of only `#abbr(…)` tags defines them and shows nothing. Every other occurrence of a defined term on the page, as a whole word, then gets its meaning too; code, links and formulas are left alone.
- `==` needs text right after it and right before the closing `==`, so `a == b` stays text.

And these are blocks:

```text
#cols(2:1)
Left column, any Markdown.
#col
Right column.
#colse

#vs[Polling][Interrupts]
Reaction :: When the loop comes around :: Right away
CPU load :: High :: Low
#vse

#quote[Donald Knuth](The Art of Computer Programming) Premature optimization is the root of all evil.

#vocab(German, English)
#vocab Hund :: dog
#vocab Katze :: cat :: Die Katze schläft.
```

- **`#cols`**: columns side by side. `#col` starts the next column; what comes before the first `#col` is a column too. `#cols(2:1)` sets their widths, otherwise they are equal. On narrow screens they stack.
- **`#vs[A][B]`**: a comparison table, one row per line: `A's side :: B's side`, or `aspect :: A's side :: B's side`. The `::` needs a space on each side, so `std::vector` stays text. Without `#vse`, it ends at a blank line.
- **`#quote[Author](Work)`**: a quotation. Author and work are optional. With text on its line it is that line; otherwise end it with `#quotee`.
- **`#vocab word :: translation`**: consecutive lines form one table, and a third part adds an example column. `#vocab(German, English)` on the first line names the columns; otherwise they are Word, Translation and Example.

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

Only your page knows where the other notes are, so it has to open them. Pass `onOpenNote` to `attachMarkdown`, or as a prop of `MarkdownFrame`:

```typescript
import { attachMarkdown, findHeading, scrollToHeading } from "@markusharnusek/markdown-converter";

attachMarkdown(output, {
    async onOpenNote({ page, heading }) {  // as written in the link
        await showPage(page);              // your function: converts and shows the page
        if (heading) {
            const found = findHeading(converter.headings, heading);
            if (found) scrollToHeading(output, found.id); // scrolls only the box that holds it
        }
    },
});
```

Links to a heading of the same page scroll inside their container and leave the address alone.

To save checked goals, pass `onGoalChecked` (see [Connecting the Page](#connecting-the-page)). To restore them, set `checked` on the checkboxes after converting: their `data-goal-index` indexes `goals`.

The content is also returned as data: `headings`, `definitions` and `goals`, both by `convertMarkdown` and on `MarkdownConverter` after `convert`.

## Math

Formulas are written in **LaTeX** and become MathML, which browsers draw themselves: there is no script or font to load. The showcase has an example of every element.

| Syntax | Element |
| --- | --- |
| `$x^2$` | Formula in a line of text, also in tables, lists, titles and questions |
| `$$ … $$` | Formula on its own line, or over several lines |
| `x^2^`, `H~2~O` | Superscript and subscript, without spaces inside |
| `#formula[Name]` | Formula with a legend of its symbols and units |
| `#steps` | Derivation: aligned lines, each with a reason |
| `#matrix` | Matrix from simple rows |
| `#plot(sin(x), -5..5)` | Function graph |
| `#geo` | Triangles, angles, circles, vectors… |
| `#numline(-3..3)` | Number line with intervals |
| `#truth(A && B)` | Truth table |
| `#unit(5 km/h -> m/s)` | Unit conversion, also in a line of text |
| `#chem(2H2 + O2 -> 2H2O)` | Chemical equation, also in a line of text |

Every `#` element takes an optional `[title]`, which puts it in a box like those of the [Knowledge Structure](#knowledge-structure). `#formula` always has one. A mistake is shown in place, is listed in `issues`, and never stops the conversion.

### Formulas

- **Dollar signs**: a price such as "$5 and $10" stays text, because a formula has no space inside its dollars, and no digit behind the last one. Write `\$` for a dollar sign in any case.
- **Several lines**: `\\` starts a new line in a `$$` formula, and `&` marks where the lines are aligned. A blank line inside `$$` is not possible.
- **What is supported**: fractions, roots, indices, sums, integrals and limits, `\left…\right`, Greek letters and the usual symbols, functions, accents, `\text`, the alphabets (`\mathbb`, `\mathbf`, `\mathcal`…), the environments `matrix` (all brackets), `cases`, `array`, `aligned` and `gathered`, and `\ce{…}` for chemistry. There are no macros and no packages. An unknown command is reported.
- **Look**: the font is `--md-font-math`. It must be a font for math, such as Cambria Math or STIX Two Math.

### Blocks

These end with their name plus `e`, and need no end tag when they are a single line:

```text
#formula[Ohm's law] U = R \cdot I
U :: Voltage :: V
R :: Resistance :: \Omega
I :: Current :: A
#formulae

#steps
2x + 4 = 10
2x = 6 :: subtract 4
x = 3 :: divide by 2
#stepse

#matrix(square) A =
1 2 | 3
4 5 | 6
#matrixe

#numline(-5..5)
x > -2 :: first inequality
[-1, 3) :: second
#numlinee
```

- **`#formula`**: below the formula, a line per symbol: `symbol :: meaning :: unit`. The unit is optional.
- **`#steps`**: `formula :: reason`. The lines are aligned at their first relation outside brackets, such as `=` or `\le`, or at an `&`.
- **`#matrix`**: cells are separated by spaces, or by commas if one contains a space; `|` draws a line between columns. The brackets are `round`, `square`, `det` or `plain`. On one line, `;` separates the rows: `#matrix A = 1 2; 3 4`.
- **`#numline`**: each line is an interval (`[-1, 2)`, `]0, 1]`, `(-inf, 3]`), a set `{1, 2}`, or an inequality (`-1 < x <= 2`), with an optional label.

### Geometry

```text
#geo[A right triangle](grid)
triangle A(0, 0) B(4, 0) C(4, 3) :: $a$, $b$, $c$
angle B A C :: $\alpha$
#geoe
```

One shape per line, with an optional label. A point has its position where it is first used, and after that its name, which starts with a capital letter, is enough. `(grid)` adds axes and a grid.

| Shape | |
| --- | --- |
| `point A(1, 2)` | One or more points |
| `segment A B`, `line A B` | A line between two points, or beyond them |
| `vector (0, 0) (3, 2)` | An arrow. With one point, it starts at the origin |
| `triangle A B C`, `triangle 3 4 5` | From its corners, or from its sides a, b and c. Labels: `a, b, c`, opposite the corners |
| `polygon A B C D` | Labels: its sides, starting at the first corner |
| `circle M(0, 0) 2` | Center and radius. A label also draws the radius |
| `angle A B C` | The angle at `B`. Without a label, it shows its size |

### Graphs, Logic, Units and Chemistry

- **`#plot(f(x) = x^2, 2x + 1, -3..3, -1..9)`**: up to four functions, then the range of x (-10 to 10 if left out), and optionally that of y. It knows `sin`, `cos`, `tan`, their inverses, `sinh`, `cosh`, `tanh`, `sqrt`, `cbrt`, `exp`, `ln`, `log` (base 10), `log2`, `abs`, `floor`, `ceil`, `round`, `sign`, `min`, `max`, `pi` and `e`. A range written with `pi` is numbered in multiples of it.
- **`#truth(A && !B, A -> B)`**: up to five variables. The operators are `&&`, `||`, `!`, `^` (exclusive or), `->` and `<->`, or the words `and`, `or`, `not`, `xor`, `nand`, `nor` and `xnor`.
- **`#unit(20 °C -> °F)`**: SI units with their prefixes, and common others (`km/h`, `mph`, `bar`, `kWh`, `eV`, `rpm`, `KiB`, `in`, `lb`…). Units are combined with spaces, `/`, brackets and exponents: `J/(kg K)`, `m/s^2`. A result that had to be rounded, to six digits, has an ≈.
- **`#chem(...)`**: numbers become indices, and a sign directly behind a formula its charge: `Na+`, `SO4^2-`. The arrows are `->`, `<-`, `<->` and `<=>`, with text above and below as in `->[heat][catalyst]`. Also `(aq)`, `(s)`, `(l)`, `(g)`, `^14_6C` for isotopes, and a `v` or `^` standing alone for a precipitate or a gas. It does not check whether an equation is balanced.

## Diagrams

Diagrams and charts are written as text, and place their parts themselves. They become inline SVG or HTML without scripts, in the colors of the theme, and with a description for screen readers. The showcase has an example of every element.

| Tag | Element |
| --- | --- |
| `#flow` | Flowchart |
| `#state` | State machine |
| `#er` | Data model: tables and how they are related |
| `#class` | UML class diagram |
| `#seq` | Sequence diagram |
| `#cycle` | Circular process |
| `#chart(bar)`, `#chart(line)`, `#chart(pie)` | Chart from simple rows |
| `#tree` | Indented text as a tree, or a file structure |
| `#mindmap` | Indented text as a mind map |
| `#timeline` | Events by date |
| `#venn` | Two or three overlapping sets |
| `#fig[Caption]` | Any content with a number and a caption |
| `#svg` | An SVG image of your own |

Each ends with its name plus `e`, such as `#flow` … `#flowe`. An optional `[title]` puts it in a box like those of the [Knowledge Structure](#knowledge-structure). Text can hold inline Markdown and formulas. A mistake is shown in place, is listed in `issues`, and never stops the conversion.

### Boxes and Arrows

```text
#flow[Reading a button](right)
(Start) -> Read the pin -> Pressed?
Pressed? -> Count the press : yes
Pressed? -> Read the pin : no
#flowe

#state
* -> Red
Red -> Green : timer
Green -> *
#statee
```

- The same text is always the same box. The arrows are `->`, `<-` and `<->`, and `--` is a line without one. The label comes after a colon with a space on both sides.
- In `#flow`, a text that ends with `?` is a decision, and one in round brackets a start or an end. In `#state`, `*` is the start on the left of an arrow, and the end on its right.
- `#flow`, `#state`, `#er` and `#class` go from top to bottom, or from left to right with `(right)`.

### Tables and Classes

```text
#er
Customer
  id : int PK
  name : text
Customer 1--n Order : places
#ere

#class
Sensor <<interface>>
  +read(): float
TemperatureSensor ..|> Sensor
Station "1" *-- "1..n" Sensor : has
#classe
```

A line at the margin is a box or a connection. The lines indented below a box are its rows: columns with an optional type and `PK`, `FK` or `UK`, or members, where those with brackets are methods.

The connections of classes are `--|>` (is a), `..|>` (implements), `*--` (is made of), `o--` (has), `-->` (uses), `..>` (depends on) and `--`. Each also works the other way round.

### Sequences

```text
#seq
Client -> Server : request
note Server : Looks it up
Server --> Client : answer
#seqe
```

`-->` is a dashed line, for answers. A note is next to one participant, or over two: `note Client, Server : text`. The participants are in the order they appear; a line with only a name sets its place.

### Charts

```text
#chart[Current](bar, mA)
:: Running, Sleeping
Microcontroller :: 24, 1.2
Display :: 42, -
#charte
```

The unit is optional. A chart shows up to four series, whose names go above the first row; one series needs no name. Numbers have a decimal point, and `-` is a missing value. A pie has one value per row, and up to eight slices. Pointing at a bar, a dot or a slice shows its value.

### Trees, Mind Maps, Timelines, Cycles and Sets

```text
#tree
src/
  main.c :: starts here
#treee

#timeline
1971 :: Intel 4004
  Details, indented below.
#timelinee

#venn
C :: only in C
C++ :: only in C++
C & C++ :: in both
#venne
```

- **`#tree`**: if a name ends with `/`, all lines get the icon of a folder or a file.
- **`#mindmap`**: indented like a tree. The first line is in the middle.
- **`#cycle`**: a step per line, clockwise from the top.

### Figures and SVG

```text
#fig[The circuit] ![Circuit diagram](circuit.svg)

#svg(A red circle)
<svg viewBox="0 0 20 20" width="80"><circle cx="10" cy="10" r="8" fill="var(--md-negative)"/></svg>
#svge
```

`#fig` counts its figures, and holds any Markdown up to `#fige`. `#svg` takes a description of what it shows; a `<title>` in the drawing works too. It is written again from a list of known shapes, text elements and attributes, so scripts, styles, links, images and animations are left out, and reported.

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

Checking and scoring is done by `attachMarkdown`, on the element that shows the HTML. `MarkdownFrame` calls it for you and takes the same callbacks as props:

```typescript
import { attachMarkdown } from "@markusharnusek/markdown-converter";

attachMarkdown(output, {
    onAnswer: (result) => save(result),     // a question outside an exam was checked
    onExamResult: (result) => save(result), // an exam was finished, or an open answer graded
    onCardRated: (result) => save(result),  // a flash card was rated
    onGoalChecked: (result) => save(result), // a learning goal was checked or unchecked
});
```

Call it once: it works for every later conversion shown in that element. The callbacks are optional, and nothing is saved without them. Converting again starts all questions and decks fresh.

The content is also returned as data: `convertMarkdown` returns `questions`, `exams` and `cardSets`, and `MarkdownConverter` keeps them under the same names after `convert`. The results refer to them by index. Cards and prompts are Markdown, not HTML.

Mistakes in the source, such as a missing end tag or a question without a right option, are listed in `issues` with their line, and never fail the conversion.

## How to Import and Use

The converter is published to GitHub Packages as `@markusharnusek/markdown-converter`. It has no runtime dependencies; React is only needed for the `/react` entry point.

### Installing

GitHub Packages needs a token to install from, even for a public package. Create a classic personal access token with the `read:packages` scope, then in the project that uses the converter:

1. Add an `.npmrc` next to its `package.json` (commit this one, it holds no secret):
    ```ini
    @markusharnusek:registry=https://npm.pkg.github.com
    //npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
    ```
2. Set `GITHUB_TOKEN` to the token in your environment (in GitHub Actions, the workflow's own `secrets.GITHUB_TOKEN` works, with `packages: read`), and install:
    ```sh
    npm install @markusharnusek/markdown-converter
    ```

### In React

`MarkdownFrame` is a scrolling frame that shows one `.mdp` document, with every control working. It fills the height its parent gives it.

```tsx
import "@markusharnusek/markdown-converter/styles.css";
import { MarkdownFrame } from "@markusharnusek/markdown-converter/react";
import intro from "./notes/intro.mdp?raw"; // Vite; or pass src="/notes/intro.mdp" to fetch it

export function Notes() {
    return (
        <div style={{ height: "100vh" }}>
            <MarkdownFrame
                source={intro}
                theme="system"
                onOpenNote={({ page, heading }) => navigate(page, heading)}
                onExamResult={(result) => save(result)}
                onConvert={({ meta, headings, issues }) => setOutline(headings)}
            />
        </div>
    );
}
```

| Prop | What it does |
|------|--------------|
| `source` | The markdown to show. |
| `src` | Or the URL of a `.mdp` file to fetch; the frame scrolls to the top when it changes. `onLoadError` is told when it fails. |
| `theme` | `inherit` (default: follows the `dark-mode` class on `<html>`), `light`, `dark` or `system` (follows the reader's setting). |
| `onOpenNote` | Opens a `[[Page#Heading]]` link. See [Links Between Notes](#links-between-notes). |
| `onAnswer`, `onExamResult`, `onCardRated`, `onGoalChecked` | What the reader did. See [Connecting the Page](#connecting-the-page). |
| `onConvert` | Called after each conversion with the result: `meta`, `headings`, `questions`, `issues`… |
| `className`, `style`, `aria-label` | Passed to the frame. |
| `ref` | Gives `scrollToHeading(idOrText)`, which scrolls the frame, and not the page, to a heading, and `element`, the frame itself. |

#### Contents and Outlines

The frame has no contents menu of its own, because every app shows navigation its own way. It gives you what one needs: the `headings` from `onConvert` (`id`, `level`, `text`), and `scrollToHeading` on a ref. For a table of contents inside the document itself, there is `#toc` (see [Knowledge Structure](#knowledge-structure)).

```tsx
const frame = useRef<MarkdownFrameHandle>(null);
const [headings, setHeadings] = useState<Heading[]>([]);

<nav>
    {headings.filter((h) => h.level <= 2).map((h) => (
        <button key={h.id} onClick={() => frame.current?.scrollToHeading(h.id)}>{h.text}</button>
    ))}
</nav>
<MarkdownFrame ref={frame} source={notes} onConvert={(result) => setHeadings(result.headings)} />
```

The HTML is built from a string, so the frame also renders on the server; only the controls need the browser. The HTML is not sanitized: show only Markdown you trust.

Several frames can share a page. Their element ids repeat, though (headings are `0`, `1`…), so a link from outside a frame to a heading should search that frame: `frame.querySelector('[id="3"]')`.

### Without React

```typescript
import "@markusharnusek/markdown-converter/styles.css";
import MarkdownConverter, { attachMarkdown } from "@markusharnusek/markdown-converter";

const converter = new MarkdownConverter([]);
const output = document.getElementById("output")!;
attachMarkdown(output, { getCode: (index) => converter.codeBlocks[index] }); // once
output.innerHTML = converter.convert("# Hello World!", "");                // as often as you like
```

The generated HTML has no inline event handlers: each control names its action in a `data-md-…` attribute, and `attachMarkdown` listens once on the container. It handles the copy buttons, links to other notes and headings, and the self-testing elements. It returns a function that removes its listeners. `scrollToHeading(container, id)` scrolls a heading into view inside the box that scrolls it, without moving the page around it.

### Styling and Themes

The output is wrapped in `<div class="markdown-body">`, and the stylesheet only styles what is inside it. Colors, type sizes and spacing are `--md-…` custom properties on `.markdown-body`: override them there to theme the output. To use them in your own page, add the `markdown-theme` class to the element (for example `<html class="markdown-theme">`, then `background: var(--md-bg)`).

Dark mode is either the `dark-mode` class on `<html>`, for the whole page, or `data-md-theme="dark"` or `"light"` on any element around the output, which wins over the class. `MarkdownFrame`'s `theme` prop sets that attribute.

### Publishing a New Version

Raise `version` in `app/package.json`, then push a tag with the same version: `git tag v0.2.0 && git push origin v0.2.0`. The workflow in `.github/workflows/publish.yml` builds the package and publishes it. To build it locally, run `npm run build:lib` in `app/`: it writes `app/lib/`.

To see every feature, open the showcase at <https://markusharnusek.github.io/MarkDownConverter/>, an editor with a live preview. To run it locally, run `npm install` and then `npm run dev` in `app/`. It is a React app in `app/src/showcase/` that uses `MarkdownFrame`, and `.github/workflows/pages.yml` deploys it on every push to `main`.

Note that empty lines will be display as a `<br>` in the html to enhance spacing flexibility. Spacing is consistent: one empty line between two blocks is one line of text, two empty lines are two lines, and blocks with no empty line between them are a small fixed gap apart. A heading has extra space above it and stays close to what it introduces. Consecutive lines of text stay together, like the lines of one paragraph.

## Q&A

**Q: Can I use custom fonts?**
A: Yes, you can add your own fonts to the `assets/fonts` directory and update the CSS file to incorporate them into your project.

**Q: Does it support images?**
A: Yes, the converter fully supports images. Simply include them in your Markdown, and they will be rendered seamlessly in the HTML output.

**Q: Are themes supported?**
A: Yes, the Markdown Converter comes with built-in support for both dark and light themes: add the `dark-mode` class to `<html>`, or `data-md-theme="dark"` to an element around the output (see [Styling and Themes](#styling-and-themes)). Every color, size and spacing value is a documented `--md-…` CSS variable in `markdown-styles.css`, so you can customize the themes to suit your needs.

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
