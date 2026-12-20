# Markdown Converter Showcase

Welcome! This document demonstrates **every feature** of the converter. Edit it on the left and watch the preview update live.

## Text Formatting

This is a regular paragraph with **bold**, *italic*, ~~strikethrough~~ and `inline code`.

You can also combine them, for example **bold with `code` inside**.

Empty lines render as line breaks, which gives you full control over spacing.

### Heading Levels

# Heading 1
## Heading 2
### Heading 3
#### Heading 4
##### Heading 5
###### Heading 6

## Links and Images

A [regular link](https://github.com) opens in a new tab.

A standard image:

![Info icon](/src/assets/icons/circle-info.svg)

Images can be scaled with the custom `(<width>)` or `(<width>x<height>)` extension:

![Small icon](/src/assets/icons/circle-check.svg)(32)

![Wide icon](/src/assets/icons/triangle-exclamation.svg)(96x48)

## Lists

### Unordered

- First item
- Second item with **bold** text
* Asterisks work too
+ And so do plus signs

### Ordered

1. Prepare the input
2. Run the converter
3. Enjoy the output

## Tables

| Feature | Syntax | Custom |
| --- | --- | --- |
| Image scaling | `![Alt](url)(64)` | Yes |
| Message blocks | `#ih` / `#ib` | Yes |
| Calculations | `#cal` | Yes |
| Bold | `**text**` | No |

## Message Blocks

Each block has a header (`h`) and one or more body lines (`b`). Avoid colons in the text, as they are used internally.

#ih Information
#ib Use info blocks for additional context.
#ib Multiple body lines are grouped into the same block.

#+h Do
#+b Use positive blocks for recommendations and best practices.

#wh Warning
#wb Use warning blocks to draw attention to critical details.

#-h Don't
#-b Use negative blocks for actions that should be avoided.

## Calculations

Wrap lines between two `#cal` markers to get a calculation block.

#cal
V = I * R
P = V * I
P = I^2 * R
#cal

## Standard Code Blocks

```
Plain fenced code is escaped and shown as is.
<div>No highlighting here</div>
```

## Enhanced Code Blocks

Line numbers, syntax highlighting and a copy button, using `#codefs(<language>)` and `#codefe`.

#codefs(c)
#include <stdio.h>

// Blink an LED a few times
int main(void) {
    const int count = 5;

    for (int i = 0; i < count; i++) {
        printf("Blink %d\n", i + 1);
    }

    return 0;
}
#codefe

#codefs(javascript)
function greet(name) {
    /* Say hello */
    const message = "Hello, " + name + "!";
    console.log(message);
}

greet("World");
#codefe

## Sources

Consecutive `#src[<description>](<link>)` lines are grouped into one collapsible element.

#src[Markdown Guide](https://www.markdownguide.org)
#src[MDN Web Docs](https://developer.mozilla.org)
#src[GitHub Flavored Markdown Spec](https://github.github.com/gfm/)

## Buttons

#bh(demo-button) Button Heading
#bb Button blocks have a heading with an ID and a body.

Inline buttons use the `[[Label](id)]` syntax, for example [[Click me](inline-button)].

---

That's everything. Happy converting!
