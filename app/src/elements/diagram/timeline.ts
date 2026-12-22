import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { parseEscapedInline } from "../../core/inline-parser.ts";
import { SourceError } from "../../core/source-error.ts";
import { readIndentedLines, renderFramed } from "../frame.ts";
import { splitPair } from "../self-test/answers.ts";

interface TimelineEvent {
	date: string;
	title: string;
	details: string[];
}

/** `#timeline[title]`: `date :: event` per line, in the order they are written, with indented lines below for details. */
export function renderTimeline(block: Block, context: ConversionContext): string {
	return renderFramed("timeline", block, context, () => {
		const events: TimelineEvent[] = [];
		for (const { text, indent, line } of readIndentedLines(block)) {
			const last = events.at(-1);
			if (indent > 0 && last) {
				last.details.push(text);
				continue;
			}
			const pair = splitPair(text);
			if (!pair?.left || !pair.right) {
				const error = new SourceError(`"${text}" is not an event. Events are written as date :: event.`);
				error.line = line;
				throw error;
			}
			events.push({ date: pair.left, title: pair.right, details: [] });
		}
		if (events.length === 0) throw new SourceError("This #timeline is empty. Write an event per line, such as 1971 :: The first microprocessor.");

		const items = events.map(({ date, title, details }) => {
			const paragraphs = details.map((detail) => `<p class="markdown-timeline-detail">${parseEscapedInline(detail)}</p>`);
			return (
				`<li class="markdown-timeline-event"><p class="markdown-timeline-date">${parseEscapedInline(date)}</p>` +
				`<div><p class="markdown-timeline-title">${parseEscapedInline(title)}</p>${paragraphs.join("")}</div></li>`
			);
		});
		return `<ol class="markdown-timeline">${items.join("")}</ol>`;
	});
}
