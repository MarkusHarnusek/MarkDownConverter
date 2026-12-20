/** `` `code` ``. Its content is not escaped, and the other inline rules have already run on it. */
export function renderInlineCode(text: string): string {
	return text.replace(/`(.*?)`/g, '<code class="markdown-code">$1</code>');
}
