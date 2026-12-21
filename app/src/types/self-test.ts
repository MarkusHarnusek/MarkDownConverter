import type { GoalResult } from "./knowledge.ts";

/**
 * What a question asks for. A question can mix several: `blanks` in its text, and any of the
 * answer tags. `open` is a question the reader grades themselves.
 */
export type AnswerKind = "blanks" | "choice" | "true-false" | "input" | "match" | "order" | "label" | "open";

/** One `#q` … `#qe` question. */
export interface Question {
	/** The text of the `#q` line, as markdown. Empty when the question starts on the next line. */
	prompt: string;
	points: number;
	/** The answers it asks for, in document order. */
	kinds: AnswerKind[];
	/** Index of its exam in `exams`, or null when it is not part of one. */
	examIndex: number | null;
}

/** One `#exam` … `#exame` exam. */
export interface Exam {
	title: string | null;
	/** Percentage of the points needed to pass. */
	passPercent: number;
	/** Sum of the points of its questions. */
	points: number;
	/** Indexes of its questions in `questions`. */
	questionIndexes: number[];
}

/** One side each, as markdown. */
export interface Card {
	front: string;
	back: string;
}

/** A `#cards` … `#cardse` collection, or a run of `#card` lines outside one. */
export interface CardSet {
	title: string | null;
	cards: Card[];
}

/** Something wrong with a custom block. It never stops the conversion. */
export interface BlockIssue {
	/** Line in the source, counted from 1. */
	line: number;
	message: string;
}

/** How one question was answered. */
export interface QuestionResult {
	/** Index in `MarkdownConverter.questions`. */
	questionIndex: number;
	/** Index in `MarkdownConverter.exams`, or null. */
	examIndex: number | null;
	/** Points reached; partly right answers get part of the points. */
	score: number;
	points: number;
	/** False while an open question waits for the reader to grade it. */
	graded: boolean;
}

/** How one exam went. */
export interface ExamResult {
	/** Index in `MarkdownConverter.exams`. */
	examIndex: number;
	score: number;
	points: number;
	/** Whole percentage of the points reached. */
	percent: number;
	passed: boolean;
	/** False while open questions wait for the reader to grade them. */
	graded: boolean;
	questions: QuestionResult[];
}

/** How the reader rated one flash card. */
export interface CardResult {
	/** Index in `MarkdownConverter.cardSets`. */
	setIndex: number;
	/** Index in the set's `cards`. */
	cardIndex: number;
	known: boolean;
}

/** Called with what the reader did, so that the host page can save it. */
export interface SelfTestCallbacks {
	/** A question outside an exam was checked. */
	onAnswer?(result: QuestionResult): void;
	/** An exam was finished. Called again when the reader grades one of its open questions. */
	onExamResult?(result: ExamResult): void;
	/** A flash card was rated. */
	onCardRated?(result: CardResult): void;
	/** A learning goal was checked or unchecked. */
	onGoalChecked?(result: GoalResult): void;
}

/** What a control in the generated HTML asks for. */
export type SelfTestAction =
	| "reveal-blank"
	| "edit"
	| "question-key"
	| "check"
	| "retry"
	| "show-answer"
	| "grade"
	| "pick-match"
	| "move-up"
	| "move-down"
	| "drag"
	| "exam-go"
	| "exam-previous"
	| "exam-next"
	| "exam-finish"
	| "exam-retry"
	| "exam-restart"
	| "card-flip"
	| "card-previous"
	| "card-next"
	| "card-known"
	| "card-repeat"
	| "deck-key"
	| "deck-shuffle"
	| "deck-swap"
	| "deck-restart"
	| "deck-repeat"
	| "check-goal";

/** Handles every control of the self-testing elements and the learning goals. createSelfTest makes one. */
export type SelfTestHandler = (element: HTMLElement, action: SelfTestAction, event?: Event) => void;
