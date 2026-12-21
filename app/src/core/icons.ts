import type { MessageType } from "../types/index.ts";

type IconName = MessageType | "copy" | "previous" | "next" | "up" | "down" | "shuffle" | "swap" | "grip";

/** Wraps the inner markup of a 24×24 stroke icon. It takes the text color, and is hidden from assistive technology. */
function icon(paths: string): string {
	return `<svg class="markdown-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
}

/**
 * Inline SVG icons used in the generated HTML. Inline, they need no asset URLs, and follow the
 * theme through `currentColor`. They mirror the files in `assets/icons/`.
 */
export const ICONS: Readonly<Record<IconName, string>> = {
	copy: icon(
		'<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M16 8V5.5A2.5 2.5 0 0 0 13.5 3h-8A2.5 2.5 0 0 0 3 5.5v8A2.5 2.5 0 0 0 5.5 16H8"/>',
	),
	positive: icon('<circle cx="12" cy="12" r="9.5"/><path d="M7.75 12.25l3 3 5.5-5.5"/>'),
	warning: icon(
		'<path d="M10.27 4.03a2 2 0 0 1 3.46 0l7.98 13.97A2 2 0 0 1 19.98 21H4.02a2 2 0 0 1-1.73-3z"/><path d="M12 9.5V14"/><circle cx="12" cy="17.25" r="1.25" fill="currentColor" stroke="none"/>',
	),
	negative: icon('<circle cx="12" cy="12" r="9.5"/><path d="M8.75 8.75l6.5 6.5M15.25 8.75l-6.5 6.5"/>'),
	info: icon(
		'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.75" r="1.25" fill="currentColor" stroke="none"/>',
	),
	previous: icon('<path d="M14.5 6l-6 6 6 6"/>'),
	next: icon('<path d="M9.5 6l6 6-6 6"/>'),
	up: icon('<path d="M6 14.5l6-6 6 6"/>'),
	down: icon('<path d="M6 9.5l6 6 6-6"/>'),
	shuffle: icon(
		'<path d="M3 7h3.5a4 4 0 0 1 3.3 1.7l4.4 6.6a4 4 0 0 0 3.3 1.7H21M18 4l3 3-3 3M3 17h3.5a4 4 0 0 0 3.3-1.7M14.2 8.7A4 4 0 0 1 17.5 7H21M18 14l3 3-3 3"/>',
	),
	swap: icon('<path d="M4 8.5h15M15.5 5l3.5 3.5-3.5 3.5M20 15.5H5M8.5 12L5 15.5 8.5 19"/>'),
	grip: icon('<path d="M9 6v.01M9 12v.01M9 18v.01M15 6v.01M15 12v.01M15 18v.01"/>'),
};
