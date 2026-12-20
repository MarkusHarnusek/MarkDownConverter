// The showcase page: an editor with a live preview. Not part of the library.
import MarkdownConverter from "./index.ts";
import showcaseMarkdown from "./showcase.md?raw";

const converter = new MarkdownConverter([], []);
const input = requireElement<HTMLTextAreaElement>("markdown-input");
const output = requireElement<HTMLDivElement>("markdown-output");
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
	const label = button.querySelector(".code-copy-text");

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

// Called by the generated HTML.
window.toggleSources = (id) => {
	document.getElementById(id)?.classList.toggle("expanded");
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
