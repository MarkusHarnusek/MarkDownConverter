import MarkdownConverter from "./markdown-converter.js";
import showcaseMarkdown from "./showcase.md?raw";

const converter = new MarkdownConverter([], []);
const input = document.getElementById("markdown-input");
const output = document.getElementById("markdown-output");

function updatePreview() {
	const markdown = input.value;
	const html = converter.convert(markdown, "");
	output.innerHTML = html;
}

// Make copy function available globally for onclick handler
window.copyCodeBlock = async function (button) {
	const codeBlock = button.closest(".markdown-formatted-code");
	const codeIndex = parseInt(codeBlock.getAttribute("data-code-index"));
	const code = converter.codeBlocks[codeIndex];
	const textSpan = button.querySelector(".code-copy-text");

	try {
		await navigator.clipboard.writeText(code);
		textSpan.textContent = "Copied!";
		setTimeout(() => {
			textSpan.textContent = "Copy";
		}, 2000);
	} catch (err) {
		console.error("Failed to copy code: ", err);
		textSpan.textContent = "Failed";
		setTimeout(() => {
			textSpan.textContent = "Copy";
		}, 2000);
	}
};

input.addEventListener("input", updatePreview);

// Pre-fill the editor with the showcase document
input.value = showcaseMarkdown;
updatePreview();

const savedTheme = localStorage.getItem("theme");
if (savedTheme === "dark") {
	document.documentElement.classList.add("dark-mode");
}
