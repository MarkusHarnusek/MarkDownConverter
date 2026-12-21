import { getMainAnswer, splitAlternatives } from "../../core/answer.ts";
import { escapeHtml } from "../../core/escape.ts";

const MIN_WIDTH = 5;
const MAX_WIDTH = 28;

interface TypedInput {
	/** The accepted answers, as the author wrote them. */
	answer: string;
	/** What it is called for screen readers. */
	label: string;
	className?: string;
	id?: string;
	/** Compare as code: see matchesAnswer. */
	isCode?: boolean;
	/** The unit shown after the input. It may be typed too. */
	unit?: string;
}

/** A text field that knows its answer. It is about as wide as the longest accepted answer. */
export function renderTypedInput({ answer, label, className = "", id, isCode, unit }: TypedInput): string {
	const longest = Math.max(...splitAlternatives(answer).map((alternative) => getMainAnswer(alternative).length));
	const width = Math.min(Math.max(longest + 1, MIN_WIDTH), MAX_WIDTH);
	const attributes = [
		id && `id="${id}"`,
		`class="${`markdown-input ${className}`.trim()}"`,
		`data-answer="${escapeHtml(answer)}"`,
		isCode && "data-code",
		unit && `data-unit="${escapeHtml(unit)}"`,
		`style="--md-input-width: ${width}ch"`,
		`aria-label="${escapeHtml(label)}"`,
	].filter(Boolean);
	return `<input type="text" ${attributes.join(" ")} autocomplete="off" autocapitalize="off" spellcheck="false" />`;
}
