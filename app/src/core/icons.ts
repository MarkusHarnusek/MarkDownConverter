import type { BoxName } from "../elements/knowledge/box.ts";
import type { MessageType } from "../types/index.ts";

type IconName = MessageType | BoxName | "note" | "folder" | "copy" | "previous" | "next" | "up" | "down" | "shuffle" | "swap" | "grip";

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
	def: icon(
		'<path d="M3.5 5.5a2 2 0 0 1 2-2h5.67a2 2 0 0 1 1.42.59l7.32 7.32a2 2 0 0 1 0 2.83l-5.67 5.67a2 2 0 0 1-2.83 0l-7.32-7.32a2 2 0 0 1-.59-1.42z"/><circle cx="8.25" cy="8.25" r="1.25" fill="currentColor" stroke="none"/>',
	),
	fold: icon('<path d="M8 7.5l4-4 4 4M8 16.5l4 4 4-4M3.5 12h17"/>'),
	key: icon('<circle cx="8" cy="16" r="4.5"/><path d="M11.25 12.75L20.5 3.5M16 8l3.5 3.5"/>'),
	thm: icon('<path d="M18 7.5v-3H6l6.5 7.5L6 19.5h12v-3"/>'),
	lemma: icon('<path d="M6.5 4h1.6a2 2 0 0 1 1.89 1.34l4.52 13.32A2 2 0 0 0 16.4 20h1.1M11.5 10L6.5 20"/>'),
	proof: icon('<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M7.75 12.25l3 3 5.5-5.5"/>'),
	ex: icon('<path d="M3.5 20.5l1.25-5L16.3 3.95a2 2 0 0 1 2.83 0l.92.92a2 2 0 0 1 0 2.83L8.5 19.25zM13.75 6.5l3.75 3.75"/>'),
	mistake: icon(
		'<path d="M8.3 3h7.4L21 8.3v7.4L15.7 21H8.3L3 15.7V8.3z"/><path d="M12 7.5v5"/><circle cx="12" cy="16.25" r="1.25" fill="currentColor" stroke="none"/>',
	),
	mnemonic: icon('<path d="M9 17.5c0-2.25-3-3.75-3-8.25a6 6 0 0 1 12 0c0 4.5-3 6-3 8.25zM10 21h4"/>'),
	tldr: icon('<path d="M4 6h16M4 12h16M4 18h9"/>'),
	goals: icon(
		'<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none"/>',
	),
	toc: icon('<path d="M9 6h11M9 12h11M9 18h11M4 6v.01M4 12v.01M4 18v.01"/>'),
	glossary: icon('<path d="M12 6.5c-1.5-1.5-4-2-9-2V18c5 0 7.5.5 9 2 1.5-1.5 4-2 9-2V4.5c-5 0-7.5.5-9 2zM12 6.5V20"/>'),
	prereq: icon('<path d="M5.5 21V3.5M5.5 4.5h13L16 8.75 18.5 13h-13"/>'),
	note: icon('<path d="M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9zM13 3v6h6"/>'),
	formula: icon('<path d="M3 13.5h2.5l3 6.5L12.5 4H21M14.5 10.5l5 6.5M19.5 10.5l-5 6.5"/>'),
	steps: icon('<path d="M3 20h5v-5h5v-5h5V5h3"/>'),
	matrix: icon('<path d="M7.5 3.5h-4v17h4M16.5 3.5h4v17h-4M9.5 8.5v.01M14.5 8.5v.01M9.5 15.5v.01M14.5 15.5v.01"/>'),
	plot: icon('<path d="M4 3.5V20h16.5M8 15.5c3 0 3.25-9 6-9s3 5 6 5"/>'),
	geo: icon('<path d="M3.5 19.5L17 4.5l3.5 15zM10.5 19.5a7 7 0 0 0-2.3-5.2"/>'),
	numline: icon('<path d="M2.5 12h19M6 8.5v7M18 8.5v7"/><circle cx="12" cy="12" r="2.75" fill="currentColor" stroke="none"/>'),
	truth: icon('<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 9h18M14 3v18"/>'),
	unit: icon('<rect x="2.5" y="7" width="19" height="10" rx="2"/><path d="M7.25 7v4M12 7v5M16.75 7v4"/>'),
	chem: icon('<path d="M8 3h8M9.5 3v6.5l-5.1 8.6A2 2 0 0 0 6.1 21h11.8a2 2 0 0 0 1.7-2.9l-5.1-8.6V3M7.25 14.5h9.5"/>'),
	folder: icon('<path d="M3 7a2 2 0 0 1 2-2h4l2.5 3H19a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
	flow: icon(
		'<rect x="8" y="2.5" width="8" height="5.5" rx="1.5"/><rect x="2.5" y="16" width="8" height="5.5" rx="1.5"/><rect x="13.5" y="16" width="8" height="5.5" rx="1.5"/><path d="M12 8v4M6.5 16v-2a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v2"/>',
	),
	chart: icon('<path d="M3 20.5h18M6.5 16.5v-5M12 16.5v-12M17.5 16.5v-8"/>'),
	tree: icon('<path d="M5 3v13.5a2 2 0 0 0 2 2h3M5 9.5h5M14 9.5h6M14 18.5h6"/>'),
	mindmap: icon(
		'<circle cx="12" cy="12" r="3.5"/><path d="M9 10L5.5 7M15 10l3.5-3M9 14l-3.5 3M15 14l3.5 3"/><circle cx="4.25" cy="6" r="1.75"/><circle cx="19.75" cy="6" r="1.75"/><circle cx="4.25" cy="18" r="1.75"/><circle cx="19.75" cy="18" r="1.75"/>',
	),
	timeline: icon('<circle cx="12" cy="12" r="9.5"/><path d="M12 6.5V12l3.5 2.5"/>'),
	seq: icon('<path d="M5 3v18M19 3v18M5 8.5h10M12.5 5.5l3 3-3 3M19 16H9M11.5 13l-3 3 3 3"/>'),
	state: icon(
		'<circle cx="5.25" cy="12" r="3.25"/><circle cx="18.75" cy="12" r="3.25"/><path d="M8.5 12h6M12.25 9.25L15 12l-2.75 2.75"/>',
	),
	er: icon(
		'<ellipse cx="12" cy="5.5" rx="8.5" ry="3"/><path d="M3.5 5.5v13c0 1.65 3.8 3 8.5 3s8.5-1.35 8.5-3v-13M3.5 12c0 1.65 3.8 3 8.5 3s8.5-1.35 8.5-3"/>',
	),
	class: icon('<rect x="3.5" y="3" width="17" height="18" rx="2.5"/><path d="M3.5 8.5h17M7.5 12.5h6M7.5 16.5h8"/>'),
	cycle: icon('<path d="M20.5 12a8.5 8.5 0 0 1-15 5.5M3.5 12a8.5 8.5 0 0 1 15-5.5M19 2.5v4.25h-4.25M5 21.5v-4.25h4.25"/>'),
	venn: icon('<circle cx="8.75" cy="12" r="6.25"/><circle cx="15.25" cy="12" r="6.25"/>'),
	trace: icon('<path d="M4 5h7M4 12h7M4 19h7M17.5 4.5v15M14 16l3.5 3.5L21 16"/>'),
	svg: icon(
		'<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3.5 17.5l5-5 4 4 3-3 5 5"/><circle cx="15.5" cy="8.75" r="1.25" fill="currentColor" stroke="none"/>',
	),
};
