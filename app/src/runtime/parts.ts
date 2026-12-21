import type { AnswerKind } from "../types/index.ts";
import { getMainAnswer, matchesAnswer } from "../core/answer.ts";
import { addCorrection, setMark } from "./marks.ts";
import { clearLinks } from "./match.ts";
import { itemsOf, listOf, mixSteps, sortSteps } from "./order.ts";

/*
 * How each kind of answer is read and marked. The right answers are in the data attributes that
 * elements/self-test/answers.ts writes.
 */

export interface PartScore {
	right: number;
	total: number;
	/** 0 to 1: the share of the points. */
	fraction: number;
}

interface PartHandler {
	/** Whether the reader has answered all of it. */
	isAnswered(part: Element): boolean;
	/** Marks each answer that was given as right or wrong. */
	check(part: Element): PartScore;
	/** After check: shows what would have been right. */
	reveal(part: Element): void;
	/** Takes back everything the reader entered. */
	reset(part: Element): void;
}

type CheckedKind = Exclude<AnswerKind, "open">;

const all = <T extends HTMLElement>(part: Element, selector: string): T[] => Array.from(part.querySelectorAll<T>(selector));

function countRight(marks: readonly boolean[]): PartScore {
	const right = marks.filter(Boolean).length;
	return { right, total: marks.length, fraction: marks.length > 0 ? right / marks.length : 0 };
}

/* === Text fields: blanks, #input and #label === */

function isFieldRight(field: HTMLInputElement): boolean {
	const { answer = "", unit = "", code } = field.dataset;
	let given = field.value.trim();
	if (unit && given.endsWith(unit) && given !== unit) given = given.slice(0, -unit.length);
	return matchesAnswer(given, answer, code !== undefined);
}

function createFieldsHandler(selector: string): PartHandler {
	const fieldsOf = (part: Element) => all<HTMLInputElement>(part, selector);
	return {
		isAnswered: (part) => fieldsOf(part).every((field) => field.value.trim() !== ""),
		check: (part) =>
			countRight(
				fieldsOf(part).map((field) => {
					const isRight = isFieldRight(field);
					setMark(field, isRight ? "right" : "wrong");
					return isRight;
				}),
			),
		reveal(part) {
			for (const field of fieldsOf(part)) {
				if (field.dataset.mark !== "wrong") continue;
				const icon = field.nextElementSibling;
				addCorrection(icon ?? field, getMainAnswer(field.dataset.answer ?? ""));
			}
		},
		reset(part) {
			for (const field of fieldsOf(part)) field.value = "";
		},
	};
}

/* === #mc === */

const choice: PartHandler = {
	isAnswered: (part) => part.querySelector("input:checked") !== null,
	check(part) {
		const inputs = all<HTMLInputElement>(part, "input");
		const isRight = (input: HTMLInputElement) => input.dataset.correct !== undefined;
		const chosen = inputs.filter((input) => input.checked);
		for (const input of chosen) setMark(input.parentElement!, isRight(input) ? "right" : "wrong");

		// Wrong choices cost as much as right ones gain, so choosing everything is worth nothing.
		const total = inputs.filter(isRight).length;
		const right = chosen.filter(isRight).length;
		const wrong = chosen.length - right;
		return { right, total, fraction: total > 0 ? Math.max(0, right - wrong) / total : 0 };
	},
	reveal(part) {
		for (const input of all<HTMLInputElement>(part, "input[data-correct]:not(:checked)")) {
			setMark(input.parentElement!, "missed");
		}
	},
	reset(part) {
		for (const input of all<HTMLInputElement>(part, "input")) input.checked = false;
	},
};

/* === #tf === */

const statementsOf = (part: Element) => all(part, ".markdown-statement");
const optionOf = (statement: Element, selector: string) =>
	statement.querySelector<HTMLInputElement>(selector)?.parentElement ?? null;

const trueFalse: PartHandler = {
	isAnswered: (part) => statementsOf(part).every((statement) => optionOf(statement, "input:checked") !== null),
	check: (part) =>
		countRight(
			statementsOf(part).map((statement) => {
				const chosen = statement.querySelector<HTMLInputElement>("input:checked");
				const isRight = chosen?.value === statement.dataset.answer;
				setMark(statement, isRight ? "right" : "wrong");
				return isRight;
			}),
		),
	reveal(part) {
		for (const statement of statementsOf(part)) {
			if (statement.dataset.mark !== "wrong") continue;
			const option = optionOf(statement, `input[value="${statement.dataset.answer}"]`);
			if (option) option.dataset.mark = "missed";
		}
	},
	reset: choice.reset,
};

/* === #match === */

const termsOf = (part: Element) => all(part, '[data-side="term"]');

const match: PartHandler = {
	isAnswered: (part) => termsOf(part).every((term) => term.dataset.choice !== undefined),
	check: (part) =>
		countRight(
			termsOf(part).map((term) => {
				const isRight = term.dataset.choice === term.dataset.answer;
				setMark(term, isRight ? "right" : "wrong");
				return isRight;
			}),
		),
	reveal(part) {
		for (const term of termsOf(part)) {
			if (term.dataset.mark === "wrong") addCorrection(term.querySelector("[data-letter-slot]")!, term.dataset.answer ?? "");
		}
	},
	reset: clearLinks,
};

/* === #order === */

const order: PartHandler = {
	isAnswered: (part) => listOf(part).dataset.moved !== undefined,
	check: (part) =>
		countRight(
			itemsOf(listOf(part)).map((item, i) => {
				// Steps that were never moved are no answer, even where they happen to fit.
				const isRight = order.isAnswered(part) && Number(item.dataset.position) === i;
				setMark(item, isRight ? "right" : "wrong");
				return isRight;
			}),
		),
	reveal: (part) => sortSteps(listOf(part)),
	reset: (part) => mixSteps(listOf(part)),
};

const HANDLERS: Readonly<Record<CheckedKind, PartHandler>> = {
	blanks: createFieldsHandler(".markdown-blank-input"),
	choice,
	"true-false": trueFalse,
	input: createFieldsHandler("input"),
	match,
	order,
	label: createFieldsHandler("input"),
};

/** The answers a question asks for, ready to use. Empty for an open question. */
export function readParts(question: Element): { check(): PartScore; isAnswered(): boolean; reveal(): void; reset(): void }[] {
	const parts = all(question, "[data-part]")
		.filter((part) => part.dataset.part !== "open")
		.map((part) => ({ part: part as Element, kind: part.dataset.part as CheckedKind }));
	// Blanks are spread over the question's text, so the question itself is their element.
	if (question.querySelector(".markdown-blank-input")) parts.unshift({ part: question, kind: "blanks" });

	return parts.map(({ part, kind }) => {
		const handler = HANDLERS[kind];
		return {
			isAnswered: () => handler.isAnswered(part),
			check: () => handler.check(part),
			reveal: () => handler.reveal(part),
			reset: () => handler.reset(part),
		};
	});
}
