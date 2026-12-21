// The showcase page: an editor with a live preview. Not part of the library.
import MarkdownConverter, { createSelfTest } from "./index.ts";
import showcaseMarkdown from "./showcase.mdp?raw";

const converter = new MarkdownConverter([], []);
const input = requireElement<HTMLTextAreaElement>("markdown-input");
const output = requireElement<HTMLDivElement>("markdown-output");
const status = requireElement<HTMLOutputElement>("status");
const themeToggle = requireElement<HTMLButtonElement>("themeToggle");

function requireElement<T extends HTMLElement>(id: string): T {
	const element = document.getElementById(id);
	if (!element) {
		throw new Error(`index.html has no element with id "${id}"`);
	}
	return element as T;
}

function updatePreview(): void {
	output.innerHTML = converter.convert(input.value, "");
	const [issue, ...others] = converter.issues;
	const more = others.length > 0 ? ` (and ${others.length} more)` : "";
	status.textContent = issue ? `Line ${issue.line}: ${issue.message}${more}` : "";
}

function applyTheme(isDark: boolean): void {
	document.documentElement.classList.toggle("dark-mode", isDark);
	const label = themeToggle.querySelector(".icon-text");
	if (label) {
		label.textContent = isDark ? "Light Mode" : "Dark Mode";
	}
}

// Called by the generated HTML.
window.copyCodeBlock = async (button) => {
	const codeBlock = button.closest(".markdown-formatted-code");
	const index = Number.parseInt(codeBlock?.getAttribute("data-code-index") ?? "", 10);
	const code = converter.codeBlocks[index];
	const label = button.querySelector(".markdown-formatted-code-copy-label");

	const showLabel = (text: string) => {
		if (label) label.textContent = text;
	};

	if (code === undefined) {
		return;
	}

	try {
		await navigator.clipboard.writeText(code);
		showLabel("Copied!");
	} catch (err) {
		console.error("Failed to copy code: ", err);
		showLabel("Failed");
	}
	setTimeout(() => showLabel("Copy"), 2000);
};

// Also called by the generated HTML. A study app would save these results; the showcase shows them.
window.selfTest = createSelfTest({
	onAnswer({ questionIndex, score, points }) {
		status.textContent = `onAnswer: question ${questionIndex}, ${score} of ${points}`;
	},
	onExamResult({ examIndex, score, points, percent, passed }) {
		status.textContent = `onExamResult: exam ${examIndex}, ${score} of ${points}, ${percent}%, ${passed ? "passed" : "not passed"}`;
	},
	onCardRated({ setIndex, cardIndex, known }) {
		status.textContent = `onCardRated: set ${setIndex}, card ${cardIndex}, ${known ? "known" : "to repeat"}`;
	},
	onGoalChecked({ goalIndex, checked }) {
		status.textContent = `onGoalChecked: goal ${goalIndex}, ${checked ? "checked" : "not checked"}`;
	},
});

// Also called by the generated HTML. An app would open the page; the showcase has only this one.
window.openNote = ({ dataset: { notePage, noteHeading } }) => {
	status.textContent = `openNote: page "${notePage}"${noteHeading ? `, heading "${noteHeading}"` : ""}`;
};

themeToggle.addEventListener("click", () => {
	const isDark = !document.documentElement.classList.contains("dark-mode");
	applyTheme(isDark);
	localStorage.setItem("theme", isDark ? "dark" : "light");
});

input.addEventListener("input", updatePreview);

// Pre-fill the editor with the showcase document
input.value = showcaseMarkdown;
updatePreview();

applyTheme(localStorage.getItem("theme") === "dark");
