import type { MessageType, Signature, SignaturePart } from "../types/index.ts";
import { parseInline } from "../core/inline-parser.ts";
import { MESSAGE_TAGS, renderMessageBlock } from "./message-block.ts";

/*
 * Message blocks span several lines, so they are built in two passes. During line parsing,
 * each tag line becomes a marker line in the HTML:
 *
 *     SIGNATURE_START:<type>:<part>:<content HTML>
 *
 * groupSignatureBlocks then merges each run of consecutive markers of one type into one block.
 * Fields are split on ":", so a colon in the content truncates it.
 */

const MARKER_PREFIX = "SIGNATURE_START:";

const MESSAGE_TYPES: ReadonlySet<string> = new Set<MessageType>(["info", "positive", "warning", "negative"]);

interface Marker {
	type: MessageType;
	part: SignaturePart;
	content: string;
}

/** The marker line for a message tag line, or null when the line has no message tag. */
export function encodeSignatureLine(line: string): string | null {
	for (const { pattern, type, part } of MESSAGE_TAGS) {
		if (pattern.test(line)) {
			return `${MARKER_PREFIX}${type}:${part}:${parseInline(line.replace(pattern, ""))}`;
		}
	}

	return null;
}

/** Replaces each run of consecutive marker lines of one type with the block's HTML. */
export function groupSignatureBlocks(html: string): string {
	const result: string[] = [];
	// Typed through the initializer: annotated, it would stay narrowed to null in the loop.
	let current = null as Signature | null;

	for (const line of html.split("\n")) {
		const marker = decodeMarker(line);

		if (!marker) {
			if (current) {
				result.push(renderMessageBlock(current));
				current = null;
			}
			result.push(line);
		} else if (current?.type === marker.type) {
			// A second heading in the same run replaces the first.
			if (marker.part === "heading") {
				current.heading = marker.content;
			} else {
				current.bodies.push(marker.content);
			}
		} else {
			if (current) {
				result.push(renderMessageBlock(current));
			}
			current = {
				type: marker.type,
				heading: marker.part === "heading" ? marker.content : null,
				bodies: marker.part === "body" ? [marker.content] : [],
			};
		}
	}

	if (current) {
		result.push(renderMessageBlock(current));
	}

	return result.join("\n");
}

/** Lines that are not well-formed markers, such as code block lines that look like one, are content. */
function decodeMarker(line: string): Marker | null {
	if (!line.startsWith(MARKER_PREFIX)) return null;

	const [, type = "", part = "", content] = line.split(":");
	if (!isMessageType(type) || (part !== "heading" && part !== "body") || content === undefined) {
		return null;
	}

	return { type, part, content };
}

function isMessageType(value: string): value is MessageType {
	return MESSAGE_TYPES.has(value);
}
