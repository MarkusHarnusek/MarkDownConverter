/*
 * Animations that CSS transitions cannot do, such as elements that change places. They use the
 * motion tokens of markdown-styles.css, so they match the rest, and are instant for people who
 * ask for reduced motion.
 */

type DurationToken = "--md-duration" | "--md-duration-slow" | "--md-duration-slower";

const MOVE_ID = "markdown-move";

/** A token as `element` sees it: they are set on `.markdown-body`, not on the page. */
function readToken(element: Element, name: string): string {
	return getComputedStyle(element).getPropertyValue(name).trim();
}

/** In milliseconds. 0 with reduced motion, or without the stylesheet. */
export function readDuration(element: Element, token: DurationToken): number {
	const value = readToken(element, token);
	const amount = Number.parseFloat(value) || 0;
	return value.endsWith("ms") ? amount : amount * 1000;
}

export function animate(element: Element, keyframes: Keyframe[], token: DurationToken = "--md-duration-slow"): Animation {
	return element.animate(keyframes, { duration: readDuration(element, token), easing: readToken(element, "--md-ease") || "ease-out" });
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

/**
 * Scrolls `element` to the top of the box that scrolls it, and only that box: in a
 * `MarkdownFrame`, the frame, not the page around it. `scrollIntoView` would scroll every
 * scrolling ancestor. Its `scroll-margin-top` is kept free above it.
 */
export function scrollToTop(element: Element): void {
	const behavior = readDuration(element, "--md-duration") > 0 ? "smooth" : "auto";
	const margin = Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
	const top = element.getBoundingClientRect().top - margin;
	const scroller = findScroller(element);
	if (scroller) {
		scroller.scrollTo({ top: top - scroller.getBoundingClientRect().top - scroller.clientTop + scroller.scrollTop, behavior });
	} else {
		window.scrollTo({ top: top + window.scrollY, behavior });
	}
}

/** The nearest ancestor that scrolls its content, or null when that is the page. */
function findScroller(element: Element): HTMLElement | null {
	for (let node = element.parentElement; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
		const { overflowY } = getComputedStyle(node);
		if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) return node;
	}
	return null;
}
