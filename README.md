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
5. Define the global function the generated HTML calls: `copyCodeBlock(button)`, for the copy button of code blocks. Its block's `data-code-index` indexes `converter.codeBlocks`, and you can report the result in the button's `.markdown-formatted-code-copy-label`. `app/src/main.ts` shows an implementation.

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
