import { useImperativeHandle, useRef, type Ref } from "react";

export interface EditorHandle {
	/** Selects line `line` (counted from 1) and scrolls it to the upper third of the editor. */
	goToLine(line: number): void;
}

interface EditorProps {
	value: string;
	onChange(value: string): void;
	ref?: Ref<EditorHandle>;
}

/**
 * The source pane's text field. Long lines wrap, so the height of a line is not fixed: a hidden
 * copy with the same width measures how far down a line starts.
 */
export function Editor({ value, onChange, ref }: EditorProps) {
	const field = useRef<HTMLTextAreaElement>(null);
	const mirror = useRef<HTMLTextAreaElement>(null);

	useImperativeHandle(ref, () => ({
		goToLine(line) {
			const element = field.current;
			const measure = mirror.current;
			if (!element || !measure) return;
			const lines = element.value.split("\n");
			const start = lines.slice(0, line - 1).reduce((sum, text) => sum + text.length + 1, 0);
			const end = start + (lines[line - 1]?.length ?? 0);

			measure.value = element.value.slice(0, start);
			const top = measure.scrollHeight - parseFloat(getComputedStyle(measure).paddingBottom);
			element.focus({ preventScroll: true });
			element.setSelectionRange(start, end);
			element.scrollTo({ top: top - element.clientHeight / 3 });
		},
	}));

	return (
		<>
			<textarea
				ref={field}
				className="editor"
				value={value}
				onChange={(event) => onChange(event.target.value)}
				spellCheck={false}
				autoCapitalize="off"
				autoComplete="off"
				aria-label="Markdown source"
			/>
			<textarea ref={mirror} className="editor editor-mirror" aria-hidden="true" tabIndex={-1} readOnly />
		</>
	);
}
