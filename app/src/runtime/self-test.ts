import type { SelfTestAction, SelfTestCallbacks, SelfTestHandler } from "../types/index.ts";
import { flipCard, goByCard, rateCard, repeatUnknown, restartDeck, shuffleDeck, swapSides } from "./deck.ts";
import { finishExam, goByPage, goToQuestion, isFinished, restartExam, retryMistakes, showResult, updateExam } from "./exam.ts";
import { pickItem } from "./match.ts";
import { moveStep, startDrag } from "./order.ts";
import {
	checkQuestion,
	gradeQuestion,
	isChecked,
	isUntouched,
	readResult,
	retryQuestion,
	revealAnswers,
	setStatus,
	updateActions,
} from "./question.ts";

/**
 * Makes the handler of the controls of the generated HTML, which checks answers, scores exams and
 * turns flash cards. `attachMarkdown` makes one and calls it; use this only to wire the events
 * yourself. It needs no setup per conversion: everything it has to know is in the HTML. Pass
 * callbacks to save what the reader did.
 */
export function createSelfTest(callbacks: SelfTestCallbacks = {}): SelfTestHandler {
	const questionOf = (element: Element) => element.closest<HTMLElement>(".markdown-question")!;
	const examOf = (element: Element) => element.closest<HTMLElement>(".markdown-exam");
	const deckOf = (element: Element) => element.closest<HTMLElement>(".markdown-deck")!;

	const onEdit = (element: HTMLElement) => {
		const exam = examOf(element);
		if (exam) updateExam(exam);
		else setStatus(questionOf(element), "");
	};

	const check = (question: HTMLElement) => {
		if (isChecked(question)) return;
		if (isUntouched(question)) {
			setStatus(question, "Answer the question first.");
			return;
		}
		checkQuestion(question);
		updateActions(question);
		callbacks.onAnswer?.(readResult(question));
	};

	const rate = (element: HTMLElement, isKnown: boolean) => {
		const result = rateCard(deckOf(element), isKnown);
		if (result) callbacks.onCardRated?.(result);
	};

	const withExam = (run: (exam: HTMLElement, element: HTMLElement) => void) => (element: HTMLElement) => {
		const exam = examOf(element);
		if (exam) run(exam, element);
	};

	const actions: Readonly<Record<SelfTestAction, (element: HTMLElement, event?: Event) => void>> = {
		"reveal-blank": toggleBlank,

		edit: onEdit,
		"question-key"(question, event) {
			const isField = event?.target instanceof HTMLInputElement && event.target.type === "text";
			if (!isField || (event as KeyboardEvent).key !== "Enter" || examOf(question)) return;
			// Checking moves the focus to a button, which this key press must not activate.
			event.preventDefault();
			check(question);
		},
		check: (element) => check(questionOf(element)),
		retry(element) {
			const question = questionOf(element);
			retryQuestion(question);
			updateActions(question);
		},
		"show-answer"(element) {
			const question = questionOf(element);
			revealAnswers(question);
			updateActions(question);
		},
		grade: withExam((exam, element) => {
			gradeQuestion(questionOf(element), element);
			updateExam(exam);
			// While mistakes are retried there is no result yet: finishing the exam counts the grade.
			if (!isFinished(exam)) return;
			// Not inside the optional call: without a callback, its arguments are never evaluated.
			const result = showResult(exam);
			callbacks.onExamResult?.(result);
		}),
		"pick-match"(element) {
			pickItem(element);
			onEdit(element);
		},
		"move-up"(element) {
			moveStep(element.closest<HTMLElement>(".markdown-order-item")!, "up");
			onEdit(element);
		},
		"move-down"(element) {
			moveStep(element.closest<HTMLElement>(".markdown-order-item")!, "down");
			onEdit(element);
		},
		drag(item, event) {
			if (event instanceof PointerEvent && !isChecked(questionOf(item))) startDrag(item, event, () => onEdit(item));
		},

		"exam-go": withExam((exam, element) => goToQuestion(exam, Number(element.dataset.page))),
		"exam-previous": withExam((exam) => goByPage(exam, -1)),
		"exam-next": withExam((exam) => goByPage(exam, 1)),
		"exam-finish": withExam((exam) => {
			const result = finishExam(exam);
			if (result) callbacks.onExamResult?.(result);
		}),
		"exam-retry": withExam(retryMistakes),
		"exam-restart": withExam(restartExam),

		"card-flip"(element, event) {
			// A click on the card itself turns it too, unless it was meant for something else.
			const isCard = element.classList.contains("markdown-card");
			const isOnControl = event?.target instanceof Element && event.target.closest("a, button, summary, input") !== null;
			if (isCard && (isOnControl || document.getSelection()?.isCollapsed === false)) return;
			flipCard(deckOf(element));
		},
		"card-previous": (element) => goByCard(deckOf(element), -1),
		"card-next": (element) => goByCard(deckOf(element), 1),
		"card-known": (element) => rate(element, true),
		"card-repeat": (element) => rate(element, false),
		"deck-key"(deck, event) {
			const { key } = event as KeyboardEvent;
			if (key !== "ArrowLeft" && key !== "ArrowRight") return;
			event?.preventDefault();
			goByCard(deck, key === "ArrowRight" ? 1 : -1);
		},
		"deck-shuffle": (element) => shuffleDeck(deckOf(element)),
		"deck-swap": (element) => swapSides(deckOf(element)),
		"deck-restart": (element) => restartDeck(deckOf(element)),
		"deck-repeat": (element) => repeatUnknown(deckOf(element)),

		"check-goal"(element) {
			const { checked } = element as HTMLInputElement;
			callbacks.onGoalChecked?.({ goalIndex: Number(element.dataset.goalIndex), checked });
		},
	};

	return (element, action, event) => actions[action](element, event);
}

/** A `{{blank}}` in normal text. */
function toggleBlank(button: HTMLElement): void {
	const isShown = button.getAttribute("aria-expanded") !== "true";
	button.setAttribute("aria-expanded", String(isShown));
	button.querySelector(".markdown-blank-answer")?.setAttribute("aria-hidden", String(!isShown));
	const label = button.querySelector(".markdown-visually-hidden");
	if (label) label.textContent = isShown ? "" : "Show the hidden answer";
}
