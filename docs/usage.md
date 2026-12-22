# Usage

How to install the package, show converted notes in a page, and save what the reader does. The syntax itself is in [Syntax](syntax.md).

## Installing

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

## In React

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
| `onOpenNote` | Opens a `[[Page#Heading]]` link. See [Links Between Notes](syntax.md#links-between-notes). |
| `onAnswer`, `onExamResult`, `onCardRated`, `onGoalChecked` | What the reader did. See [Connecting the Page](#connecting-the-page). |
| `onConvert` | Called after each conversion with the result: `meta`, `headings`, `questions`, `issues`… |
| `className`, `style`, `aria-label` | Passed to the frame. |
| `ref` | Gives `scrollToHeading(idOrText)`, which scrolls the frame, and not the page, to a heading, and `element`, the frame itself. |

### Contents and Outlines

The frame has no contents menu of its own, because every app shows navigation its own way. It gives you what one needs: the `headings` from `onConvert` (`id`, `level`, `text`), and `scrollToHeading` on a ref. For a table of contents inside the document itself, there is `#toc` (see [Knowledge Structure](syntax.md#knowledge-structure)).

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

## Without React

```typescript
import "@markusharnusek/markdown-converter/styles.css";
import MarkdownConverter, { attachMarkdown } from "@markusharnusek/markdown-converter";

const converter = new MarkdownConverter([]);
const output = document.getElementById("output")!;
attachMarkdown(output, { getCode: (index) => converter.codeBlocks[index] }); // once
output.innerHTML = converter.convert("# Hello World!", "");                // as often as you like
```

The generated HTML has no inline event handlers: each control names its action in a `data-md-…` attribute, and `attachMarkdown` listens once on the container. It handles the copy buttons, links to other notes and headings, and the self-testing elements. It returns a function that removes its listeners. `scrollToHeading(container, id)` scrolls a heading into view inside the box that scrolls it, without moving the page around it.

## Styling and Themes

The output is wrapped in `<div class="markdown-body">`, and the stylesheet only styles what is inside it. Colors, type sizes and spacing are `--md-…` custom properties on `.markdown-body`: override them there to theme the output. To use them in your own page, add the `markdown-theme` class to the element (for example `<html class="markdown-theme">`, then `background: var(--md-bg)`).

Dark mode is either the `dark-mode` class on `<html>`, for the whole page, or `data-md-theme="dark"` or `"light"` on any element around the output, which wins over the class. `MarkdownFrame`'s `theme` prop sets that attribute.

## Connecting the Page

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

## Loading Files

`loadMarkdown(path)` fetches a `.md` or `.mdp` file and returns its text, which you then pass to `convert`. It returns `""` if the server responds with an error.

```typescript
const markdown = await converter.loadMarkdown("notes/derivatives.mdp");
document.body.innerHTML = converter.convert(markdown, "notes/derivatives.mdp");
```
