import { isHeading, renderHeading } from "../elements/heading.ts";
import { LINE_BREAK, isBlankLine, renderParagraph } from "../elements/paragraph.ts";
import { encodeSignatureLine } from "../elements/signature.ts";

/**
 * Converts a line that is not part of a block (code, calculation, sources, table or list):
 * a signature tag becomes a marker for groupSignatureBlocks, otherwise the line is a
 * heading, a blank line or a paragraph. `nextHeadingId` is called once per heading.
 */
export function parseLine(line: string, nextHeadingId: () => number): string {
	const marker = encodeSignatureLine(line);
	if (marker !== null) return marker;
	if (isHeading(line)) return renderHeading(line, nextHeadingId());
	if (isBlankLine(line)) return LINE_BREAK;
	return renderParagraph(line);
}
