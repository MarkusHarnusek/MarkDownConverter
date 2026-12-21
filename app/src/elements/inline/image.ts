/** `![alt](src)`, optionally followed by a size: `(width)` or `(widthxheight)`, in pixels. */
export const IMAGE_PATTERN = /!\[([^\]]*)\]\(([^)]+)\)(\(([^)]+)\))?/g;
const SIZE_PATTERN = /^(\d+)(?:x(\d+))?$/;

export function renderImages(text: string): string {
	return text.replace(IMAGE_PATTERN, (_match, alt: string, src: string, _sizeGroup: string | undefined, size: string | undefined) =>
		renderImage(alt, src, size),
	);
}

/** A size that is not digits, or digits `x` digits, is ignored. */
function renderImage(alt: string, src: string, size: string | undefined): string {
	let tag = `<img src="${src}" alt="${alt}" class="markdown-image"`;

	const dimensions = size?.match(SIZE_PATTERN);
	if (dimensions) {
		const [, width, height] = dimensions;
		tag += ` width="${width}"`;
		if (height) {
			tag += ` height="${height}"`;
		}
	}

	return tag + " />";
}
