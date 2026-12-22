import type { SelfTestAction } from "../../types/index.ts";

/** The events the generated controls listen to. `attachMarkdown` listens for each on the container. */
export const ACTION_EVENTS = ["click", "input", "keydown", "pointerdown"] as const;

export type ActionEvent = (typeof ACTION_EVENTS)[number];

/** The attribute that names the action of an element for an event: `data-md-click="check"`. */
export function actionAttribute(event: ActionEvent): string {
	return `data-md-${event}`;
}

/** Marks an element to run `action` on `event`. There are no inline handlers: see `attachMarkdown`. */
export function onAction(event: ActionEvent, action: SelfTestAction): string {
	return `${actionAttribute(event)}="${action}"`;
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
