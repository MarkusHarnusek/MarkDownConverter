import type { Signature, SignatureTag } from "../types/index.ts";

/** `#bh(id) heading`: the heading of a button block, and the block's element id. */
export const BUTTON_HEADING_PATTERN = /^#bh\(([^)]+)\)\s(.*)$/;

/** `#bb body` */
export const BUTTON_BODY_TAG: SignatureTag = { pattern: /^#bb\s/, type: "button", part: "body" };

export function renderButtonBlock({ heading, bodies, id }: Signature): string {
	let html = `<div class="markdown-button-container"${id ? ` id="${id}"` : ""}>`;

	if (heading) {
		html += `<div class="markdown-button-heading">${heading}</div>`;
	}

	for (const body of bodies) {
		html += `<div class="markdown-button-body">${body}</div>`;
	}

	return html + "</div>";
}
