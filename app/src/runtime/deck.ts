import type { CardResult } from "../types/index.ts";
import { shuffle } from "../core/shuffle.ts";
import { animate } from "./motion.ts";

/*
 * One flash card deck. The reader goes through a queue of cards, first all of them, then the
 * ones to repeat. After the last card comes the summary.
 */

interface DeckState {
	/** Indexes of the cards in this round, in order. */
	queue: number[];
	/** Place in the queue; `queue.length` is the summary. */
	position: number;
	/** The ratings of this round, by card index. */
	ratings: Map<number, "known" | "repeat">;
}

type Exit = "left" | "right" | "back";

const EXIT_TRANSFORMS: Readonly<Record<Exit, string>> = {
	left: "translateX(-45%) rotate(-5deg)",
	right: "translateX(45%) rotate(5deg)",
	back: "translateY(0.75rem) scale(0.95)",
};

// State lives as long as its element: the next conversion replaces both.
const states = new WeakMap<HTMLElement, DeckState>();

const cardsOf = (deck: Element) => Array.from(deck.querySelectorAll<HTMLElement>(".markdown-card"));
const find = <T extends HTMLElement>(deck: Element, selector: string) => deck.querySelector<T>(selector);
const actionButton = (deck: Element, action: string) => find<HTMLButtonElement>(deck, `button[data-md-click="${action}"]`);

function stateOf(deck: HTMLElement): DeckState {
	let state = states.get(deck);
	if (!state) {
		state = { queue: cardsOf(deck).map((_, i) => i), position: 0, ratings: new Map() };
		states.set(deck, state);
	}
	return state;
}

function currentCard(deck: HTMLElement): HTMLElement | null {
	const { queue, position } = stateOf(deck);
	return cardsOf(deck)[queue[position] ?? -1] ?? null;
}

/** Turns the current card over, and back. */
export function flipCard(deck: HTMLElement): void {
	const card = currentCard(deck);
	if (!card) return;
	setFlipped(card, card.dataset.flipped === undefined);
	updateControls(deck);
}

function setFlipped(card: HTMLElement, isFlipped: boolean): void {
	card.toggleAttribute("data-flipped", isFlipped);
	// The side that faces away must not take the focus, or be read out.
	for (const face of card.querySelectorAll<HTMLElement>(".markdown-card-face")) {
		face.inert = (face.dataset.side === "back") !== isFlipped;
	}
}

export function rateCard(deck: HTMLElement, isKnown: boolean): CardResult | null {
	const { queue, position, ratings } = stateOf(deck);
	const cardIndex = queue[position];
	if (cardIndex === undefined) return null;
	ratings.set(cardIndex, isKnown ? "known" : "repeat");
	show(deck, position + 1, isKnown ? "right" : "left");
	return { setIndex: Number(deck.dataset.setIndex), cardIndex, known: isKnown };
}

export function goByCard(deck: HTMLElement, step: 1 | -1): void {
	const { queue, position } = stateOf(deck);
	const target = position + step;
	if (target < 0 || target > queue.length || queue.length < 2) return;
	show(deck, target, step === 1 ? "left" : "back");
}

/** Starts a new round with all cards. */
export function restartDeck(deck: HTMLElement): void {
	startRound(
		deck,
		cardsOf(deck).map((_, i) => i),
	);
}

/** Starts a new round with the cards of this one that were not known. */
export function repeatUnknown(deck: HTMLElement): void {
	const { queue, ratings } = stateOf(deck);
	startRound(
		deck,
		queue.filter((index) => ratings.get(index) !== "known"),
	);
}

export function shuffleDeck(deck: HTMLElement): void {
	startRound(deck, shuffle(stateOf(deck).queue));
}

/** Shows the backs first, for learning in the other direction. */
export function swapSides(deck: HTMLElement): void {
	for (const card of cardsOf(deck)) {
		for (const face of card.querySelectorAll<HTMLElement>(".markdown-card-face")) {
			face.dataset.side = face.dataset.side === "front" ? "back" : "front";
		}
		setFlipped(card, false);
	}
	const button = actionButton(deck, "deck-swap");
	button?.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
	const card = currentCard(deck);
	if (card) animate(card, [{ transform: "rotateY(90deg)" }, { transform: "none" }]);
	updateControls(deck);
}

function startRound(deck: HTMLElement, queue: number[]): void {
	const old = currentCard(deck);
	states.set(deck, { queue, position: 0, ratings: new Map() });
	show(deck, 0, "back", old);
}

/** Shows the card at `position`, and lets the old one leave: to a side, or back under the deck. */
function show(deck: HTMLElement, position: number, exit: Exit, old = currentCard(deck)): void {
	const hadFocus = deck.contains(document.activeElement);
	stateOf(deck).position = position;
	const card = currentCard(deck);

	for (const other of cardsOf(deck)) {
		other.toggleAttribute("data-current", other === card);
		other.inert = other !== card;
	}
	if (card) setFlipped(card, false);

	if (old && old !== card) {
		const leave = animate(old, [
			{ transform: "none", opacity: 1, visibility: "visible", zIndex: exit === "back" ? 0 : 2 },
			{ transform: EXIT_TRANSFORMS[exit], opacity: 0, visibility: "visible", zIndex: exit === "back" ? 0 : 2 },
		]);
		// It keeps the side it shows until it is gone.
		leave.finished.then(
			() => old !== currentCard(deck) && setFlipped(old, false),
			() => {},
		);
	}
	if (card) {
		const from = exit === "back" ? { transform: EXIT_TRANSFORMS.left, opacity: 0 } : { transform: EXIT_TRANSFORMS.back, opacity: 1 };
		animate(card, [from, { transform: "none", opacity: 1 }]);
	}

	updateSummary(deck);
	updateControls(deck);
	if (hadFocus) moveFocus(deck);
}

/** To the button for the next step, so that a deck can be learned with the Enter key. */
function moveFocus(deck: HTMLElement): void {
	const target = currentCard(deck) ? find(deck, "[data-flip]") : find(deck, "[data-summary]");
	target?.focus({ preventScroll: true });
}

function updateControls(deck: HTMLElement): void {
	const { queue, position, ratings } = stateOf(deck);
	const card = currentCard(deck);
	const isFlipped = card?.dataset.flipped !== undefined;

	const flip = find(deck, "[data-flip]");
	const rating = find(deck, "[data-rating]");
	if (rating && flip) {
		const hadFocus = flip === document.activeElement || rating.contains(document.activeElement);
		rating.inert = !isFlipped;
		flip.inert = isFlipped || !card;
		if (hadFocus && card) (isFlipped ? rating.querySelector<HTMLElement>("button:last-child") : flip)?.focus({ preventScroll: true });
	} else if (flip) {
		flip.textContent = isFlipped ? "Show question" : "Show answer";
	}

	const previous = actionButton(deck, "card-previous");
	const next = actionButton(deck, "card-next");
	if (previous) previous.disabled = position === 0;
	if (next) next.disabled = position === queue.length;

	const count = find(deck, "[data-count]");
	if (count) count.textContent = card ? `${position + 1} of ${queue.length}` : "Done";
	deck.dataset.remaining = String(Math.min(Math.max(queue.length - position - 1, 0), 2));

	const progress = find(deck, ".markdown-deck-progress");
	if (!progress) return;
	while (progress.children.length > queue.length) progress.lastElementChild!.remove();
	while (progress.children.length < queue.length) progress.append(document.createElement("span"));
	queue.forEach((cardIndex, i) => {
		const segment = progress.children[i] as HTMLElement;
		segment.toggleAttribute("data-current", i === position);
		segment.dataset.rated = ratings.get(cardIndex) ?? "";
	});
}

function updateSummary(deck: HTMLElement): void {
	const summary = find(deck, ".markdown-deck-summary");
	if (!summary) return;
	const { queue, position, ratings } = stateOf(deck);
	const isShown = position === queue.length;
	if (isShown && summary.hidden) animate(summary, [{ transform: EXIT_TRANSFORMS.back, opacity: 0 }, { transform: "none", opacity: 1 }]);
	summary.hidden = !isShown;
	if (!isShown) return;

	const known = queue.filter((index) => ratings.get(index) === "known").length;
	const unknown = queue.length - known;
	find(summary, "[data-summary]")!.textContent = unknown === 0 ? "You knew every card" : `You knew ${known} of ${queue.length} cards`;
	find(summary, "[data-summary-text]")!.textContent =
		unknown === 0 ? "" : unknown === 1 ? "Go over the other one again now, while it is fresh." : `Go over the other ${unknown} again now, while they are fresh.`;
	const repeat = actionButton(summary, "deck-repeat")!;
	repeat.hidden = unknown === 0;
	repeat.textContent = unknown === 1 ? "Repeat 1 card" : `Repeat ${unknown} cards`;
}
