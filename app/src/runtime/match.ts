import { animate } from "./motion.ts";

/*
 * The terms and definitions of a `#match` answer. Picking one of each links them: the term's
 * `data-choice` is the letter of its definition, and its slot shows that letter.
 */

/** Picks a term or a definition. The order does not matter, and picking a linked pair again separates it. */
export function pickItem(item: HTMLElement): void {
	const part = item.closest<HTMLElement>("[data-part]")!;
	const picked = part.querySelector<HTMLElement>('[aria-pressed="true"]');
	if (picked) setPicked(picked, false);
	if (picked === item) return;
	if (!picked || picked.dataset.side === item.dataset.side) {
		setPicked(item, true);
		return;
	}

	const [term, definition] = item.dataset.side === "definition" ? [picked, item] : [item, picked];
	const { letter } = definition.dataset;
	if (term.dataset.choice === letter) {
		setChoice(term, undefined);
	} else {
		if (definition.dataset.shared === undefined) {
			const previous = part.querySelector<HTMLElement>(`[data-choice="${letter}"]`);
			if (previous) setChoice(previous, undefined);
		}
		setChoice(term, letter);
	}
	markUsed(part);
}

function setPicked(item: HTMLElement, isPicked: boolean): void {
	item.setAttribute("aria-pressed", String(isPicked));
}

function setChoice(term: HTMLElement, letter: string | undefined): void {
	const slot = term.querySelector("[data-letter-slot]")!;
	slot.textContent = letter ?? "";
	if (letter === undefined) {
		delete term.dataset.choice;
		return;
	}
	term.dataset.choice = letter;
	animate(slot, [{ transform: "scale(0.6)" }, { transform: "none" }]);
}

/** The definitions that are linked have a filled letter, like the slots. */
function markUsed(part: Element): void {
	for (const definition of part.querySelectorAll<HTMLElement>("[data-letter]")) {
		const isUsed = part.querySelector(`[data-choice="${definition.dataset.letter}"]`) !== null;
		definition.toggleAttribute("data-used", isUsed);
	}
}

export function clearLinks(part: Element): void {
	for (const item of part.querySelectorAll<HTMLElement>("[data-side]")) {
		setPicked(item, false);
		if (item.dataset.choice !== undefined) setChoice(item, undefined);
	}
	markUsed(part);
}
