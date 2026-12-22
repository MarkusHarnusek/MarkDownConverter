/** What is wrong with a formula, an expression or a figure. It is shown in place, and never stops the conversion. */
export class SourceError extends Error {
	/** Line number in the source, or null for the line of the element. */
	line: number | null = null;
}

/** Runs `parse` for one line of a block, so that a mistake in it is reported there. */
export function atLine<T>(line: number, parse: () => T): T {
	try {
		return parse();
	} catch (error) {
		if (error instanceof SourceError) error.line ??= line;
		throw error;
	}
}
