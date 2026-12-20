import type { MessageType, Signature, SignatureTag } from "../types/index.ts";
import { ICONS } from "../core/icons.ts";

/** The heading (`…h`) and body (`…b`) tags of each message block type. */
export const MESSAGE_TAGS: readonly SignatureTag[] = [
	{ pattern: /^#\+h\s/, type: "positive", part: "heading" },
	{ pattern: /^#\+b\s/, type: "positive", part: "body" },
	{ pattern: /^#wh\s/, type: "warning", part: "heading" },
	{ pattern: /^#wb\s/, type: "warning", part: "body" },
	{ pattern: /^#-h\s/, type: "negative", part: "heading" },
	{ pattern: /^#-b\s/, type: "negative", part: "body" },
	{ pattern: /^#ih\s/, type: "info", part: "heading" },
	{ pattern: /^#ib\s/, type: "info", part: "body" },
];

/**
 * A note with the type's icon and the heading, if there is one, then each body line. The
 * heading is a paragraph, not an `<h…>`, so message blocks stay out of the document outline.
 */
export function renderMessageBlock(type: MessageType, { heading, bodies }: Pick<Signature, "heading" | "bodies">): string {
	let html = `<div class="markdown-message markdown-${type}" role="note">`;

	if (heading) {
		html += `<p class="markdown-message-heading">${ICONS[type]}<span>${heading}</span></p>`;
	}

	for (const body of bodies) {
		html += `<p class="markdown-message-body">${body}</p>`;
	}

	return html + "</div>";
}
