/** `[[label](id)]`: an inline button, a span with the given id. */
const BUTTON_LINK_PATTERN = /\[\[([^\]]+)\]\(([^)]+)\)\]/g;

/** `[text](href)`: a link that opens in a new tab. */
const LINK_PATTERN = /\[([^\]]+)\]\(([^)]+)\)/g;

export function renderButtonLinks(text: string): string {
	return text.replace(BUTTON_LINK_PATTERN, '<span id="$2" class="markdown-button">$1</span>');
}

export function renderLinks(text: string): string {
	return text.replace(LINK_PATTERN, '<a href="$2" target="_blank" class="markdown-link">$1</a>');
}
