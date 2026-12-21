/** `[text](href)`: a link that opens in a new tab. */
export const LINK_PATTERN = /\[([^\]]+)\]\(([^)]+)\)/g;

export function renderLinks(text: string): string {
	return text.replace(LINK_PATTERN, '<a href="$2" target="_blank" rel="noopener noreferrer" class="markdown-link">$1</a>');
}
