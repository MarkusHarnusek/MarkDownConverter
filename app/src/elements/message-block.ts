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

/** A box with the type's icon and the heading, if there is one, then each body line. */
export function renderMessageBlock(type: MessageType, { heading, bodies }: Pick<Signature, "heading" | "bodies">): string {
	let html = `<div class="markdown-${type}">`;

	if (heading) {
		html += `<div class="markdown-signature-header">`;
		html += `<img class="icon" src="${ICONS[type]}" alt="${type}-icon"></img>`;
		html += `<h1 class="markdown-signature-heading">${heading}</h1>`;
		html += `</div>`;
	}

	for (const body of bodies) {
		html += `<p class="markdown-signature-body">${body}</p>`;
	}

	return html + "</div>";
}
