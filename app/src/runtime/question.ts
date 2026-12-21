import type { QuestionResult } from "../types/index.ts";
import { clearMarks } from "./marks.ts";
import { readParts } from "./parts.ts";

/*
 * One question. Its state is on its element: `data-result` once it is checked ("right",
 * "partly", "wrong", or "ungraded" for an open question the reader has yet to grade) and
 * `data-score` for the points reached.
 */

const ANSWER_CONTROLS = ".markdown-blank-input, [data-part] :is(input, textarea, button)";

export function isChecked(question: HTMLElement): boolean {
	return question.dataset.result !== undefined;
}

/** Whether everything is filled in. */
export function isAnswered(question: HTMLElement): boolean {
	const text = question.querySelector("textarea");
	if (text) return text.value.trim() !== "";
	return readParts(question).every((part) => part.isAnswered());
}

/** Whether nothing is filled in. */
export function isUntouched(question: HTMLElement): boolean {
	const fields = Array.from(question.querySelectorAll<HTMLInputElement>("input"));
	const hasInput = fields.some((field) => (field.type === "text" ? field.value.trim() !== "" : field.checked));
	return !hasInput && question.querySelector("[data-choice], [data-moved]") === null;
}

/** Marks the answers, locks them and shows the explanation. Several answers count equally. */
export function checkQuestion(question: HTMLElement): void {
	const scores = readParts(question).map((part) => part.check());
	setLocked(question, true);
	setAfterAnswer(question, true);

	if (scores.length === 0) {
		question.dataset.result = "ungraded";
		return;
	}
	const fraction = scores.reduce((sum, score) => sum + score.fraction, 0) / scores.length;
	setFraction(question, fraction);

	const right = scores.reduce((sum, score) => sum + score.right, 0);
	const total = scores.reduce((sum, score) => sum + score.total, 0);
	setStatus(question, describe(fraction, right, total));
}

function describe(fraction: number, right: number, total: number): string {
	if (fraction === 1) return "Right.";
	if (total > 1 && right === total) return "You found every right answer, but also a wrong one.";
	if (right > 0) return `${right} of ${total} right.`;
	return "Not right yet.";
}

/** Shows the right answers of a checked question. */
export function revealAnswers(question: HTMLElement): void {
	question.dataset.revealed = "";
	for (const part of readParts(question)) part.reveal();
}

/** The reader's own grade for an open question: 0, 0.5 or 1. */
export function gradeQuestion(question: HTMLElement, button: HTMLElement): void {
	for (const other of question.querySelectorAll("[data-grade]")) {
		other.setAttribute("aria-pressed", String(other === button));
	}
	setFraction(question, Number(button.dataset.grade));
}

function setFraction(question: HTMLElement, fraction: number): void {
	const points = Number(question.dataset.points);
	const score = Math.round(fraction * points * 100) / 100;
	question.dataset.score = String(score);
	question.dataset.result = fraction === 1 ? "right" : fraction > 0 ? "partly" : "wrong";

	const text = question.querySelector<HTMLElement>("[data-score-text]");
	if (text) {
		text.dataset.points ??= text.textContent;
		text.textContent = `${score} of ${text.dataset.points}`;
	}
}

/** Opens a checked question for another try. What was entered stays, unless the answer was already shown. */
export function retryQuestion(question: HTMLElement): void {
	const startsOver = question.dataset.revealed !== undefined || question.dataset.result === "right";
	const firstWrong = question.querySelector<HTMLElement>('[data-mark="wrong"]');
	if (startsOver) resetQuestion(question);
	else reopen(question);

	const target = (!startsOver && firstWrong) || question;
	const control = target.matches("input") ? target : target.querySelector<HTMLElement>(ANSWER_CONTROLS);
	control?.focus({ preventScroll: true });
	if (control instanceof HTMLInputElement && control.type === "text") control.select();
}

/** Clears a question completely. */
export function resetQuestion(question: HTMLElement): void {
	reopen(question);
	for (const part of readParts(question)) part.reset();
	for (const text of question.querySelectorAll("textarea")) text.value = "";
	for (const button of question.querySelectorAll("[data-grade]")) button.setAttribute("aria-pressed", "false");
	for (const details of question.querySelectorAll<HTMLDetailsElement>(".markdown-solution")) details.open = false;
}

function reopen(question: HTMLElement): void {
	clearMarks(question);
	setLocked(question, false);
	setAfterAnswer(question, false);
	setStatus(question, "");
	delete question.dataset.result;
	delete question.dataset.score;
	delete question.dataset.revealed;

	const text = question.querySelector<HTMLElement>("[data-score-text]");
	if (text?.dataset.points) text.textContent = text.dataset.points;
}

/** The answers cannot be changed while they are marked. */
function setLocked(question: HTMLElement, isLocked: boolean): void {
	question.toggleAttribute("data-locked", isLocked);
	const controls = question.querySelectorAll<HTMLInputElement | HTMLButtonElement>(ANSWER_CONTROLS);
	for (const control of controls) control.disabled = isLocked;
}

function setAfterAnswer(question: HTMLElement, isShown: boolean): void {
	for (const element of question.querySelectorAll<HTMLElement>("[data-after-answer]")) element.hidden = !isShown;
}

export function setStatus(question: HTMLElement, text: string): void {
	const status = question.querySelector(".markdown-question-status");
	if (status) status.textContent = text;
}

/** Shows the buttons that fit the state of a question outside an exam, and moves the focus to one when its button is gone. */
export function updateActions(question: HTMLElement): void {
	const actions = question.querySelector(".markdown-question-actions");
	if (!actions) return;
	const [check, retry, showAnswer] = Array.from(actions.querySelectorAll<HTMLButtonElement>("button"));
	if (!check || !retry || !showAnswer) return;

	const hadFocus = question.contains(document.activeElement);
	check.hidden = isChecked(question);
	retry.hidden = !isChecked(question);
	showAnswer.hidden = !isChecked(question) || question.dataset.result === "right" || question.dataset.revealed !== undefined;
	if (hadFocus && isChecked(question)) retry.focus({ preventScroll: true });
}

export function readResult(question: HTMLElement): QuestionResult {
	const exam = question.closest<HTMLElement>("[data-exam-index]");
	return {
		questionIndex: Number(question.dataset.questionIndex),
		examIndex: exam ? Number(exam.dataset.examIndex) : null,
		score: Number(question.dataset.score ?? 0),
		points: Number(question.dataset.points),
		graded: question.dataset.result !== "ungraded",
	};
}
