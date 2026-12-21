import type { SelfTestAction } from "../../types/index.ts";

/** An event attribute that calls the host's global `selfTest(element, action, event)`. */
export function onAction(event: "click" | "input" | "keydown" | "pointerdown", action: SelfTestAction): string {
	return `on${event}="selfTest(this, '${action}', event)"`;
}

/** A button that calls an action. `look` picks its style, `attributes` is added as is. */
export function renderButton(
	label: string,
	action: SelfTestAction,
	look: "primary" | "secondary" | "icon" = "secondary",
	attributes = "",
): string {
	const extra = attributes && ` ${attributes}`;
	return `<button type="button" class="markdown-button markdown-button-${look}" ${onAction("click", action)}${extra}>${label}</button>`;
}
