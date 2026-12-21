import type { SourceLines } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { CodeTracker } from "../../core/block-tags.ts";
import { BLANK_PATTERN } from "../inline/blank.ts";
import { renderTypedInput } from "./typed-input.ts";

/** Private use characters: each stands for one blank, and no rule changes or splits them. */
const FIRST_PLACEHOLDER = 0xe100;
const PLACEHOLDER_PATTERN = /[\uE100-\uF8FF]/g;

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
		const lines = source.lines.map((line) => {
			if (!code.isCode(line)) return this.hideInText(line);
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

	/** Copied code must not contain placeholders: the blanks become `____`. */
	clearFromCode(context: ConversionContext, firstBlock: number): void {
		for (let i = firstBlock; i < context.codeBlocks.length; i++) {
			context.codeBlocks[i] = (context.codeBlocks[i] ?? "").replace(PLACEHOLDER_PATTERN, "____");
		}
	}

	private add(answer: string, isCode: boolean): string {
		this.blanks.push({ answer: answer.trim(), isCode });
		return String.fromCharCode(FIRST_PLACEHOLDER + this.blanks.length - 1);
	}
}
