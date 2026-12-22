import type { KeyboardEvent, PointerEvent } from "react";

const MIN = 20;
const MAX = 80;
export const DEFAULT_SPLIT = 42;

const clamp = (percent: number) => Math.min(MAX, Math.max(MIN, Math.round(percent)));

interface SplitterProps {
	/** Width of the source pane, in percent of the workspace. */
	value: number;
	onChange(value: number): void;
}

/** The seam between source and preview: drag it, move it with the arrow keys, or double-click to reset. */
export function Splitter({ value, onChange }: SplitterProps) {
	const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
		const workspace = event.currentTarget.parentElement;
		if (!workspace || event.button !== 0) return;
		event.preventDefault();
		const { left, width } = workspace.getBoundingClientRect();
		const seam = event.currentTarget;
		seam.setPointerCapture(event.pointerId);
		const move = (moveEvent: globalThis.PointerEvent) => onChange(clamp(((moveEvent.clientX - left) / width) * 100));
		const stop = () => {
			seam.removeEventListener("pointermove", move);
			seam.removeEventListener("pointerup", stop);
			seam.removeEventListener("pointercancel", stop);
		};
		seam.addEventListener("pointermove", move);
		seam.addEventListener("pointerup", stop);
		seam.addEventListener("pointercancel", stop);
	};

	const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		const steps: Record<string, number> = { ArrowLeft: value - 2, ArrowRight: value + 2, Home: MIN, End: MAX };
		const next = steps[event.key];
		if (next === undefined) return;
		event.preventDefault();
		onChange(clamp(next));
	};

	return (
		<div
			className="seam"
			role="separator"
			aria-orientation="vertical"
			aria-label="Resize the source and the preview"
			aria-valuemin={MIN}
			aria-valuemax={MAX}
			aria-valuenow={value}
			tabIndex={0}
			onPointerDown={onPointerDown}
			onKeyDown={onKeyDown}
			onDoubleClick={() => onChange(DEFAULT_SPLIT)}
		/>
	);
}
