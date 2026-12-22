/** Index of the bracket that closes the one `text` starts with, or -1. Brackets may be nested, as in `#bigo(O(n log n))`. */
export function findClosing(text: string, open: string, close: string): number {
	if (!text.startsWith(open)) return -1;
	let depth = 0;
	for (let i = 0; i < text.length; i++) {
		if (text[i] === open) depth++;
		else if (text[i] === close && --depth === 0) return i;
	}
	return -1;
}
