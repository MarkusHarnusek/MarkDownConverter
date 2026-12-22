import { ACTION_EVENTS, actionAttribute } from "../elements/self-test/action.ts";
import type { MarkdownAction, MarkdownHostOptions, SelfTestAction } from "../types/index.ts";
import { scrollToTop } from "./motion.ts";
import { createSelfTest } from "./self-test.ts";

/** How long the copy button shows its result. */
const COPY_LABEL_MS = 2000;

/**
 * Makes the converted HTML in `container` work: questions, exams, flash cards, learning goals,
 * the copy buttons of code blocks, links to other notes and links to headings. The HTML has no
 * inline handlers: each control names its action in a `data-md-<event>` attribute, and this
 * listens for those events once, on the container. So the container's content may be replaced
 * as often as you like, several containers can share a page, and a strict Content Security
 * Policy is no problem.
 *
 * Returns a function that removes the listeners.
 *
 * ```ts
 * output.innerHTML = converter.convert(source, "");
 * const detach = attachMarkdown(output, { getCode: (i) => converter.codeBlocks[i] });
 * ```
 */
export function attachMarkdown(container: HTMLElement, options: MarkdownHostOptions = {}): () => void {
	const selfTest = createSelfTest(options);

	const run = (element: HTMLElement, action: MarkdownAction, event: Event) => {
		if (action === "copy-code") void copyCode(element, options.getCode);
		else if (action === "open-note") {
			event.preventDefault();
			const { notePage = "", noteHeading = "" } = element.dataset;
			void options.onOpenNote?.({ page: notePage, heading: noteHeading }, element as HTMLAnchorElement);
		} else selfTest(element, action as SelfTestAction, event);
	};

	const listeners = ACTION_EVENTS.map((type) => {
		const attribute = actionAttribute(type);
		const listener = (event: Event) => {
			// Every marked element from the target up to the container, as inline handlers would bubble.
			const marked: HTMLElement[] = [];
			for (let node = event.target instanceof Element ? event.target : null; node; node = node.parentElement) {
				if (node instanceof HTMLElement && node.hasAttribute(attribute)) marked.push(node);
				if (node === container) break;
			}
			for (const element of marked) run(element, element.getAttribute(attribute) as MarkdownAction, event);
			if (type === "click" && marked.length === 0) followLocalLink(container, event);
		};
		container.addEventListener(type, listener);
		return { type, listener };
	});

	return () => {
		for (const { type, listener } of listeners) container.removeEventListener(type, listener);
	};
}

/**
 * Scrolls the heading with this id (see `ConversionResult.headings`) to the top of the box that
 * scrolls it, and only that box: a frame's content moves, the page around it does not. Returns
 * false when `container` has no such heading. To find a heading by its text, use `findHeading`.
 */
export function scrollToHeading(container: Element, id: number): boolean {
	const heading = container.querySelector(`[id="${id}"]`);
	if (heading) scrollToTop(heading);
	return heading !== null;
}

/**
 * Links to a part of the same page (`#3`, a heading) scroll to it in this container, without
 * touching the address. Heading ids repeat between conversions, and the host's router may own
 * the hash.
 */
function followLocalLink(container: HTMLElement, event: Event): void {
	if (!(event.target instanceof Element) || (event as MouseEvent).button !== 0) return;
	const link = event.target.closest<HTMLAnchorElement>("a[href^='#']");
	const id = link?.getAttribute("href")?.slice(1);
	if (!link || !id || !container.contains(link)) return;
	const target = container.querySelector(`#${CSS.escape(decodeURIComponent(id))}`);
	if (!target) return;
	event.preventDefault();
	scrollToTop(target);
}

/** Copies the code of the block around `button`, and says so in its label, a live region. */
async function copyCode(button: HTMLElement, getCode: MarkdownHostOptions["getCode"]): Promise<void> {
	const block = button.closest<HTMLElement>(".markdown-formatted-code");
	if (!block) return;
	const code = getCode?.(Number(block.dataset.codeIndex)) ?? readCode(block);
	const label = button.querySelector(".markdown-formatted-code-copy-label");
	const showLabel = (text: string) => {
		if (label) label.textContent = text;
	};
	try {
		await navigator.clipboard.writeText(code);
		showLabel("Copied!");
	} catch (error) {
		console.error("Failed to copy code: ", error);
		showLabel("Failed");
	}
	setTimeout(() => showLabel("Copy"), COPY_LABEL_MS);
}

/** The code of a block as shown, without the markers of its notes. */
function readCode(block: HTMLElement): string {
	return [...block.querySelectorAll(".markdown-code-line")]
		.map((line) => {
			const copy = line.cloneNode(true) as Element;
			for (const marker of copy.querySelectorAll(".markdown-code-note-marker")) marker.remove();
			return copy.textContent ?? "";
		})
		.join("\n");
}
