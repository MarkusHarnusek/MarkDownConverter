/** `~~text~~` */
export function renderStrikethrough(text: string): string {
	return text.replace(/~~(.*?)~~/g, '<del class="markdown-strikethrough">$1</del>');
}

/** `**text**`. Runs before renderItalic, which would otherwise take the asterisks. */
export function renderBold(text: string): string {
	return text.replace(/\*\*(.*?)\*\*/g, '<strong class="markdown-bold">$1</strong>');
}

/** `*text*` */
export function renderItalic(text: string): string {
	return text.replace(/\*(.*?)\*/g, '<em class="markdown-italic">$1</em>');
}
