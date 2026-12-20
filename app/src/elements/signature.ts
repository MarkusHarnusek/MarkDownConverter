import type { Signature, SignaturePart, SignatureType } from "../types/index.ts";
import { parseInline } from "../core/inline-parser.ts";
import { BUTTON_BODY_TAG, BUTTON_HEADING_PATTERN, renderButtonBlock } from "./button-block.ts";
import { MESSAGE_TAGS, renderMessageBlock } from "./message-block.ts";

/*
 * Signature blocks (message blocks and buttons) span several lines, so they are built in two
 * passes. During line parsing, each tag line becomes a marker line in the HTML:
 *
 *     SIGNATURE_START:<type>:<part>:<content HTML>[:<id>]
 *
 * groupSignatureBlocks then merges each run of consecutive markers of one type into one block.
 * Fields are split on ":", so a colon in the content truncates it.
 */

const MARKER_PREFIX = "SIGNATURE_START:";

const TAGS = [...MESSAGE_TAGS, BUTTON_BODY_TAG];

const SIGNATURE_TYPES: ReadonlySet<string> = new Set<SignatureType>(["info", "positive", "warning", "negative", "button"]);

interface Marker {
	type: SignatureType;
	part: SignaturePart;
	content: string;
	id: string | undefined;
}

/** The marker line for a signature tag line, or null when the line has no signature tag. */
export function encodeSignatureLine(line: string): string | null {
	for (const { pattern, type, part } of TAGS) {
		if (pattern.test(line)) {
			return `${MARKER_PREFIX}${type}:${part}:${parseInline(line.replace(pattern, ""))}`;
		}
	}

	const button = BUTTON_HEADING_PATTERN.exec(line);
	if (button) {
		const [, id = "", content = ""] = button;
		return `${MARKER_PREFIX}button:heading:${parseInline(content)}:${id}`;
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
				result.push(renderSignature(current));
				current = null;
			}
			result.push(line);
		} else if (current?.type === marker.type) {
			// A second heading in the same run replaces the first.
			if (marker.part === "heading") {
				current.heading = marker.content;
				if (marker.id) current.id = marker.id;
			} else {
				current.bodies.push(marker.content);
			}
		} else {
			if (current) {
				result.push(renderSignature(current));
			}
			current = {
				type: marker.type,
				heading: marker.part === "heading" ? marker.content : null,
				bodies: marker.part === "body" ? [marker.content] : [],
				id: marker.id || null,
			};
		}
	}

	if (current) {
		result.push(renderSignature(current));
	}

	return result.join("\n");
}

/** Lines that are not well-formed markers, such as code block lines that look like one, are content. */
function decodeMarker(line: string): Marker | null {
	if (!line.startsWith(MARKER_PREFIX)) return null;

	const [, type = "", part = "", content, id] = line.split(":");
	if (!isSignatureType(type) || (part !== "heading" && part !== "body") || content === undefined) {
		return null;
	}

	return { type, part, content, id };
}

function isSignatureType(value: string): value is SignatureType {
	return SIGNATURE_TYPES.has(value);
}

function renderSignature(signature: Signature): string {
	const { type } = signature;
	return type === "button" ? renderButtonBlock(signature) : renderMessageBlock(type, signature);
}
