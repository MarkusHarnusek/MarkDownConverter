import { shuffle } from "../core/shuffle.ts";
import { animate, animateMove } from "./motion.ts";

/*
 * The steps of an `#order` answer. Their order on the page is the reader's answer; `data-moved`
 * on the list tells whether it was touched.
 */

export function listOf(part: Element): HTMLElement {
	return part.querySelector<HTMLElement>(".markdown-order-list")!;
}

export function itemsOf(list: Element): HTMLElement[] {
	return Array.from(list.children) as HTMLElement[];
}

/** Moves a step one place up or down. */
export function moveStep(item: HTMLElement, direction: "up" | "down"): void {
	const neighbor = direction === "up" ? item.previousElementSibling : item.nextElementSibling;
	if (neighbor) {
		animateMove([item, neighbor as HTMLElement], () => passNeighbor(neighbor, item));
	}
	announcePosition(item);
}

/** Moves the neighbor, not the item: an element that is moved loses the focus and the pointer. */
function passNeighbor(neighbor: Element, item: HTMLElement): void {
	if (item.nextElementSibling === neighbor) item.before(neighbor);
	else item.after(neighbor);
	(item.parentElement as HTMLElement).dataset.moved = "";
}

function announcePosition(item: HTMLElement): void {
	const status = item.closest("[data-part]")?.querySelector("[data-order-status]");
	const items = itemsOf(item.parentElement!);
	if (status) status.textContent = `Position ${items.indexOf(item) + 1} of ${items.length}`;
}

/** Slides the steps into the right order. */
export function sortSteps(list: HTMLElement): void {
	const items = itemsOf(list);
	const sorted = [...items].sort((a, b) => Number(a.dataset.position) - Number(b.dataset.position));
	animateMove(items, () => list.append(...sorted));
}

/** Mixes the steps for another try. */
export function mixSteps(list: HTMLElement): void {
	const items = itemsOf(list);
	let mixed = shuffle(items);
	if (mixed.every((item, i) => Number(item.dataset.position) === i)) {
		mixed = [...mixed.slice(1), ...mixed.slice(0, 1)];
	}
	animateMove(items, () => list.append(...mixed));
	delete list.dataset.moved;
}

/**
 * Drags a step with the pointer. On a touch screen it must start on the grip, since the rest of
 * the step scrolls the page. `onEnd` is called when the step was let go.
 */
export function startDrag(item: HTMLElement, event: PointerEvent, onEnd: () => void): void {
	const target = event.target as Element;
	const isOnGrip = target.closest(".markdown-order-grip") !== null;
	if (event.button !== 0 || target.closest("button, a") || (event.pointerType === "touch" && !isOnGrip)) return;

	event.preventDefault();
	item.setPointerCapture(event.pointerId);
	item.dataset.dragging = "";
	let startY = event.clientY;

	const offset = (move: PointerEvent) => move.clientY - startY;
	const onMove = (move: PointerEvent) => {
		const { offsetHeight } = item;
		const neighbor = (offset(move) < 0 ? item.previousElementSibling : item.nextElementSibling) as HTMLElement | null;
		// Halfway over its neighbor, the step takes the neighbor's place.
		if (neighbor && Math.abs(offset(move)) > (offsetHeight + neighbor.offsetHeight) / 4) {
			const before = item.offsetTop;
			animateMove([neighbor], () => passNeighbor(neighbor, item));
			startY += item.offsetTop - before;
		}
		item.style.transform = `translateY(${offset(move)}px)`;
	};
	const onStop = () => {
		item.removeEventListener("pointermove", onMove);
		item.removeEventListener("pointerup", onStop);
		item.removeEventListener("pointercancel", onStop);
		const { transform } = item.style;
		item.style.transform = "";
		delete item.dataset.dragging;
		if (transform) animate(item, [{ transform }, { transform: "none" }]);
		announcePosition(item);
		onEnd();
	};
	item.addEventListener("pointermove", onMove);
	item.addEventListener("pointerup", onStop);
	item.addEventListener("pointercancel", onStop);
}
