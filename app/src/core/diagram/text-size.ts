import { toPlainText } from "../plain-text.ts";

/*
 * How much room a label needs. The converter has no browser to ask, so this adds up the widths of
 * the letters of League Spartan, the font of the figures, rounded up. Other fonts are close enough.
 */

export interface Size {
	width: number;
	height: number;
}

/** The size of the text in figures, in pixels, as in the stylesheet. */
export const TEXT_SIZE = 15;
const LINE_HEIGHT = 1.25;

/** The characters of each width, in em. */
const WIDTHS: readonly (readonly [width: number, characters: string])[] = [
	[0.3, " 'Iijl|,:;"],
	[0.4, "!().1[]`frt\"-J{}"],
	[0.5, "*^_cksz/?FL\\evy4T"],
	[0.6, "$+235789<=>BEKPSabdghnopqux06DRYZ~"],
	[0.7, "#ACHUVX&Nw"],
	[0.85, "%GMOQ@mW"],
];
const WIDTH_BY_CHARACTER: ReadonlyMap<string, number> = new Map(
	WIDTHS.flatMap(([width, characters]) => [...characters].map((character): [string, number] => [character, width])),
);
const OTHER_WIDTH = 0.6;
const WIDE_PATTERN = /[ᄀ-ᇿ⺀-퟿豈-﫿＀-｠\u{1f000}-\u{1faff}]/u;

/** The width of plain text on one line. */
export function measureText(text: string, size = TEXT_SIZE): number {
	let width = 0;
	for (const character of text) width += WIDTH_BY_CHARACTER.get(character) ?? (WIDE_PATTERN.test(character) ? 1.1 : OTHER_WIDTH);
	return width * size;
}

/** The size of a markdown label that wraps at `maxWidth`. A longer word makes it wider. */
export function measureLabel(markdown: string, maxWidth = Infinity, size = TEXT_SIZE): Size {
	if (markdown === "") return { width: 0, height: 0 };
	// The commands of a formula are about one letter each.
	const text = toPlainText(markdown.includes("$") ? markdown.replace(/\\[a-zA-Z]+/g, "x").replace(/[\^_{}]/g, "") : markdown);

	const space = measureText(" ", size);
	let lineCount = 1;
	let line = 0;
	let width = 0;
	for (const word of text.split(/\s+/)) {
		const wordWidth = measureText(word, size);
		if (line > 0 && line + space + wordWidth > maxWidth) {
			lineCount++;
			line = wordWidth;
		} else {
			line += (line > 0 ? space : 0) + wordWidth;
		}
		width = Math.max(width, line);
	}
	const formulaHeight = /\\[dt]?frac/.test(markdown) ? size : 0;
	return { width: Math.ceil(width), height: Math.ceil(lineCount * size * LINE_HEIGHT + formulaHeight) };
}
