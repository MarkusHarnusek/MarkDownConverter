import { ICONS } from "../core/icons.ts";

/** `missed` is a right answer that was not given. */
export type Mark = "right" | "wrong" | "missed";

const MARK_ICONS: Readonly<Record<Mark, string>> = {
	right: ICONS.positive,
	wrong: ICONS.negative,
	missed: ICONS.positive,
};
const MARK_TEXTS: Readonly<Record<Mark, string>> = {
	right: "Right",
	wrong: "Wrong",
	missed: "This is the right answer",
};

/** Colors an answer, and adds an icon with a text for screen readers. Text fields get the icon behind them. */
export function setMark(element: HTMLElement, mark: Mark): void {
	element.dataset.mark = mark;
	const icon = document.createElement("span");
	icon.className = "markdown-mark";
	icon.dataset.tone = mark;
	icon.innerHTML = `${MARK_ICONS[mark]}<span class="markdown-visually-hidden">${MARK_TEXTS[mark]}</span>`;
	if (element instanceof HTMLInputElement) element.after(icon);
	else element.append(icon);
}

/** Shows the right answer next to a wrong one. */
export function addCorrection(element: Element, text: string): void {
	const correction = document.createElement("span");
	correction.className = "markdown-correction";
	const label = document.createElement("span");
	label.className = "markdown-visually-hidden";
	label.textContent = "Right answer: ";
	correction.append(label, text);
	element.after(correction);
}

export function clearMarks(root: Element): void {
	for (const element of root.querySelectorAll<HTMLElement>("[data-mark]")) delete element.dataset.mark;
	for (const element of root.querySelectorAll(".markdown-mark, .markdown-correction")) element.remove();
}
