import type { SourceLines } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { CodeTracker, readMathBlock } from "../../core/block-tags.ts";
import { BLANK_PATTERN } from "../inline/blank.ts";
import { renderTypedInput } from "./typed-input.ts";

/** Private use characters: each stands for one blank, and no rule changes or splits them. */
const FIRST_PLACEHOLDER = 0xe100;
const PLACEHOLDER_PATTERN = /[\uE100-\uF8FF]/g;

type ContextSize = Record<"codeBlocks" | "headings" | "definitions" | "goals", number>;

export function measureContext({ codeBlocks, headings, definitions, goals }: ConversionContext): ContextSize {
	return { codeBlocks: codeBlocks.length, headings: headings.length, definitions: definitions.length, goals: goals.length };
}

interface Blank {
	answer: string;
	isCode: boolean;
}

/**
 * The `{{answer}}` blanks of one question, which become text fields, in code blocks too. The
 * answers must survive the markdown rules, so `hide` puts a placeholder in the markdown for each
 * blank, and `show` puts the text field in the HTML in its place.
 */
export class QuestionBlanks {
	private readonly blanks: Blank[] = [];

	get count(): number {
		return this.blanks.length;
	}

	hideInText(text: string): string {
		return text.replace(BLANK_PATTERN, (match, answer: string | undefined) =>
			answer === undefined ? match : this.add(answer, false),
		);
	}

	hideInLines(source: SourceLines): SourceLines {
		const code = new CodeTracker();
		let mathEnd = 0;
		const lines = source.lines.map((line, i) => {
			const kind = code.kindOf(line);
			if (kind === null && i >= mathEnd) mathEnd = readMathBlock(source, i)?.end ?? 0;
			// In LaTeX, double braces are two groups.
			if (kind === "formula" || i < mathEnd) return line;
			if (kind === null) return this.hideInText(line);
			return line.replace(/\{\{([^{}]+)\}\}/g, (_match, answer: string) => this.add(answer, true));
		});
		return { ...source, lines };
	}

	show(html: string): string {
		return html.replace(PLACEHOLDER_PATTERN, (character) => {
			const index = character.charCodeAt(0) - FIRST_PLACEHOLDER;
			const blank = this.blanks[index];
			if (!blank) return character;
			return renderTypedInput({ ...blank, label: `Blank ${index + 1}`, className: "markdown-blank-input" });
		});
	}

	/**
	 * What the context collected from the question, such as code to copy, must not contain
	 * placeholders: the blanks become `____`. `start` is its size before the question.
	 */
	clearFromContext({ codeBlocks, headings, definitions, goals }: ConversionContext, start: ContextSize): void {
		if (this.count === 0) return;
		const clear = (text: string) => text.replace(PLACEHOLDER_PATTERN, "____");
		for (let i = start.codeBlocks; i < codeBlocks.length; i++) codeBlocks[i] = clear(codeBlocks[i] ?? "");
		for (const heading of headings.slice(start.headings)) heading.markdown = clear(heading.markdown);
		for (const goal of goals.slice(start.goals)) goal.text = clear(goal.text);
		for (const definition of definitions.slice(start.definitions)) {
			definition.term = clear(definition.term);
			definition.meaning = clear(definition.meaning);
		}
	}

	private add(answer: string, isCode: boolean): string {
		this.blanks.push({ answer: answer.trim(), isCode });
		return String.fromCharCode(FIRST_PLACEHOLDER + this.blanks.length - 1);
	}
}
