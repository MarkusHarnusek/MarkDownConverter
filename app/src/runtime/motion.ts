/*
 * Animations that CSS transitions cannot do, such as elements that change places. They use the
 * motion tokens of markdown-styles.css, so they match the rest, and are instant for people who
 * ask for reduced motion.
 */

type DurationToken = "--md-duration" | "--md-duration-slow" | "--md-duration-slower";

const MOVE_ID = "markdown-move";

function readToken(name: string): string {
	return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** In milliseconds. 0 with reduced motion, or without the stylesheet. */
export function readDuration(token: DurationToken): number {
	const value = readToken(token);
	const amount = Number.parseFloat(value) || 0;
	return value.endsWith("ms") ? amount : amount * 1000;
}

export function animate(element: Element, keyframes: Keyframe[], token: DurationToken = "--md-duration-slow"): Animation {
	return element.animate(keyframes, { duration: readDuration(token), easing: readToken("--md-ease") || "ease-out" });
}

/** Makes `change`, which moves `elements` on the page, and slides each from its old place to the new one. */
export function animateMove(elements: readonly HTMLElement[], change: () => void): void {
	const before = elements.map((element) => element.getBoundingClientRect().top);
	change();
	elements.forEach((element, i) => {
		// An earlier move may still run: continue from where it got to.
		for (const animation of element.getAnimations()) {
			if (animation.id === MOVE_ID) animation.cancel();
		}
		const distance = (before[i] ?? 0) - element.getBoundingClientRect().top;
		if (distance === 0) return;
		animate(element, [{ transform: `translateY(${distance}px)` }, { transform: "none" }]).id = MOVE_ID;
	});
}

export function scrollToTop(element: Element): void {
	element.scrollIntoView({ block: "start", behavior: readDuration("--md-duration") > 0 ? "smooth" : "auto" });
}
