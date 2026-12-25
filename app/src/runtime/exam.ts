import type { ExamResult } from "../types/index.ts";
import { animate, scrollToTop } from "./motion.ts";
import { checkQuestion, isAnswered, isChecked, readResult, resetQuestion, revealAnswers } from "./question.ts";

/*
 * One exam. While it runs, its questions show no marks. `data-finished` is set once they are
 * marked, and removed when the reader tries again.
 */

const questionsOf = (exam: Element) => Array.from(exam.querySelectorAll<HTMLElement>(".markdown-question"));
const pagesOf = (exam: Element) => Array.from(exam.querySelectorAll<HTMLElement>(".markdown-exam-page"));
const buttonOf = (exam: Element, action: string) =>
	exam.querySelector<HTMLButtonElement>(`.markdown-exam-footer button[data-md-click="${action}"]`);

export const isFinished = (exam: HTMLElement) => exam.dataset.finished !== undefined;
const isPaged = (exam: HTMLElement) => exam.dataset.paged !== undefined;

const RESULT_TEXTS: Readonly<Record<string, string>> = {
	right: "right",
	partly: "partly right",
	wrong: "wrong",
	ungraded: "waiting for your grade",
};

/** Brings the numbers, the status line and the buttons in line with the questions. */
export function updateExam(exam: HTMLElement): void {
	const questions = questionsOf(exam);
	const answered = questions.filter((question) => isChecked(question) || isAnswered(question));

	exam.querySelectorAll<HTMLElement>(".markdown-exam-numbers button").forEach((button, i) => {
		const question = questions[i];
		if (!question) return;
		const { result } = question.dataset;
		const state = result ?? (answered.includes(question) ? "answered" : "");
		button.dataset.state = state;
		const text = RESULT_TEXTS[state] ?? state;
		button.setAttribute("aria-label", `Question ${i + 1}${text && `, ${text}`}`);
	});

	// The reader changed something, so "Finish anyway" has to be asked for again.
	delete exam.dataset.confirming;
	setStatus(exam, isFinished(exam) ? "" : `${answered.length} of ${questions.length} answered`);
	updateFooter(exam);
}

function setStatus(exam: Element, text: string): void {
	const status = exam.querySelector(".markdown-exam-status");
	if (status && status.textContent !== text) status.textContent = text;
}

function updateFooter(exam: HTMLElement): void {
	const pages = pagesOf(exam);
	const current = pages.findIndex((page) => !page.hidden);
	const isLast = !isPaged(exam) || current === pages.length - 1;
	const previous = buttonOf(exam, "exam-previous");
	const next = buttonOf(exam, "exam-next");
	const finish = buttonOf(exam, "exam-finish");

	const focused = document.activeElement;
	if (previous) previous.disabled = current === 0;
	if (next) next.hidden = isLast;
	if (finish) {
		finish.hidden = !isLast || isFinished(exam);
		finish.textContent = exam.dataset.confirming === undefined ? "Finish exam" : "Finish anyway";
	}
	// The button that was just used may be gone: keep the focus next to it.
	if (focused === next && isLast) (finish?.hidden ? previous : finish)?.focus({ preventScroll: true });
	if (focused === previous && current === 0) next?.focus({ preventScroll: true });
}

/** Shows one page of a paged exam; in a long one, scrolls to the question. */
export function goToQuestion(exam: HTMLElement, index: number): void {
	const pages = pagesOf(exam);
	const target = pages[index];
	if (!target) return;

	if (!isPaged(exam)) {
		const question = target.querySelector<HTMLElement>(".markdown-question")!;
		question.tabIndex = -1;
		question.focus({ preventScroll: true });
		scrollToTop(question);
		return;
	}

	const current = pages.findIndex((page) => !page.hidden);
	if (current === index) return;
	pages.forEach((page, i) => (page.hidden = i !== index));
	exam.querySelectorAll(".markdown-exam-numbers button").forEach((button, i) => {
		if (i === index) button.setAttribute("aria-current", "true");
		else button.removeAttribute("aria-current");
	});
	animate(target, [{ transform: `translateX(${index > current ? 24 : -24}px)`, opacity: 0 }, { transform: "none", opacity: 1 }]);
	updateFooter(exam);

	// A long page may have been scrolled down: start the next one at its top.
	const nav = exam.querySelector(".markdown-exam-nav");
	if (nav && target.getBoundingClientRect().top < nav.getBoundingClientRect().bottom) scrollToTop(target);
}

export function goByPage(exam: HTMLElement, step: number): void {
	goToQuestion(exam, pagesOf(exam).findIndex((page) => !page.hidden) + step);
}

/** Marks the exam. With open questions left, the first call only says so; returns null then. */
export function finishExam(exam: HTMLElement): ExamResult | null {
	const questions = questionsOf(exam);
	const missing = questions.filter((question) => !isChecked(question) && !isAnswered(question)).length;
	if (missing > 0 && exam.dataset.confirming === undefined) {
		exam.dataset.confirming = "";
		setStatus(exam, missing === 1 ? "1 question is not answered." : `${missing} questions are not answered.`);
		updateFooter(exam);
		return null;
	}

	for (const question of questions) {
		// Kept from the try before: see retryMistakes.
		if (isChecked(question)) continue;
		checkQuestion(question);
		revealAnswers(question);
	}
	exam.dataset.finished = "";
	updateExam(exam);
	const result = showResult(exam);

	const panel = exam.querySelector<HTMLElement>(".markdown-exam-result")!;
	panel.focus({ preventScroll: true });
	scrollToTop(exam);
	return result;
}

/** Fills in the result, also when the reader grades an open question afterwards. */
export function showResult(exam: HTMLElement): ExamResult {
	const questions = questionsOf(exam).map(readResult);
	const round = (value: number) => Math.round(value * 100) / 100;
	const score = round(questions.reduce((sum, question) => sum + question.score, 0));
	const points = round(questions.reduce((sum, question) => sum + question.points, 0));
	const fraction = points > 0 ? score / points : 0;
	// Numbered as shown, from 1.
	const ungraded = questions.flatMap((question, i) => (question.graded ? [] : [i + 1]));
	const result: ExamResult = {
		examIndex: Number(exam.dataset.examIndex),
		score,
		points,
		// Rounded down, so that 100% and passing mean what they say.
		percent: Math.floor(fraction * 100 + 1e-6),
		passed: fraction * 100 + 1e-6 >= Number(exam.dataset.pass),
		graded: ungraded.length === 0,
		questions,
	};

	const outcome = result.passed ? "Passed" : result.graded ? "Not passed" : "Not final yet";
	const fill = (selector: string, text: string) => (exam.querySelector(selector)!.textContent = text);
	fill("[data-percent]", `${result.percent}%`);
	fill("[data-outcome]", outcome);
	fill("[data-exam-score]", `${score} of ${points} points`);
	fill("[data-exam-ungraded]", describeUngraded(ungraded));

	const panel = exam.querySelector<HTMLElement>("[data-exam-result]")!;
	panel.dataset.passed = result.graded || result.passed ? String(result.passed) : "";
	panel.style.setProperty("--md-score", `${fraction * 100}%`);
	panel.hidden = false;
	const hasMistakes = questions.some((question) => question.graded && question.score < question.points);
	panel.querySelector<HTMLElement>(`button[data-md-click="exam-retry"]`)!.hidden = !hasMistakes;
	return result;
}

/** Reminds the reader of the open answers they still have to grade. Empty when there are none. */
function describeUngraded(numbers: readonly number[]): string {
	if (numbers.length === 0) return "";
	if (numbers.length === 1) return `Grade your answer to question ${numbers[0]} yourself, below it. Until then it counts as 0 points.`;
	const list = `${numbers.slice(0, -1).join(", ")} and ${numbers.at(-1)}`;
	return `Grade your answers to questions ${list} yourself, below each one. Until then they count as 0 points.`;
}

/** Clears the questions that were not fully right, and keeps the rest marked. */
export function retryMistakes(exam: HTMLElement): void {
	restart(exam, (question) => question.dataset.result === "wrong" || question.dataset.result === "partly");
}

export function restartExam(exam: HTMLElement): void {
	restart(exam, () => true);
}

function restart(exam: HTMLElement, shouldReset: (question: HTMLElement) => boolean): void {
	const questions = questionsOf(exam);
	const reset = questions.filter(shouldReset);
	reset.forEach(resetQuestion);
	delete exam.dataset.finished;
	exam.querySelector<HTMLElement>("[data-exam-result]")!.hidden = true;
	updateExam(exam);

	const first = reset[0];
	if (first) goToQuestion(exam, questions.indexOf(first));
}
