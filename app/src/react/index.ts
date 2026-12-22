// The React entry point of the package: `@markusharnusek/markdown-converter/react`.
import {
	createElement,
	forwardRef,
	useCallback,
	useEffect,
	useId,
	useImperativeHandle,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
	type CSSProperties,
	type ReactElement,
} from "react";
import { convertMarkdown } from "../core/block-parser.ts";
import { findHeading } from "../core/headings.ts";
import { attachMarkdown, scrollToHeading } from "../runtime/attach.ts";
import type { ConversionResult, MarkdownHostOptions } from "../types/index.ts";

/** `inherit` follows the `dark-mode` class on <html>; `system` follows the reader's setting. */
export type MarkdownTheme = "inherit" | "light" | "dark" | "system";

export interface MarkdownFrameProps extends Omit<MarkdownHostOptions, "getCode"> {
	/** The markdown (`.mdp`) to show, for example `import page from "./page.mdp?raw"`. */
	source?: string;
	/** Or the URL of a `.mdp` file to fetch. Ignored when `source` is given. */
	src?: string;
	/** Default `inherit`. */
	theme?: MarkdownTheme;
	/** Called after each conversion, with the headings, meta data, questions and issues. */
	onConvert?(result: ConversionResult): void;
	/** Called when `src` cannot be fetched. */
	onLoadError?(error: unknown): void;
	/** Added to the frame's classes. */
	className?: string;
	style?: CSSProperties;
	/** Names the frame for screen readers, for example the page title. */
	"aria-label"?: string;
}

/** What a ref to `MarkdownFrame` gives. */
export interface MarkdownFrameHandle {
	/** The scrolling element, or null before it is mounted. */
	readonly element: HTMLDivElement | null;
	/**
	 * Scrolls the frame, and only the frame, to a heading: its id (`headings[i].id` from
	 * `onConvert`), or its text, matched like `[[#Heading]]`. Returns false when there is none.
	 */
	scrollToHeading(heading: number | string): boolean;
}

/**
 * A scrolling frame that shows one markdown document, with all its controls working. It fills
 * the height its parent gives it. Import the styles once: `@markusharnusek/markdown-converter/styles.css`.
 *
 * ```tsx
 * <div style={{ height: "100vh" }}>
 *   <MarkdownFrame src="/notes/intro.mdp" theme="system" onOpenNote={({ page }) => navigate(page)} />
 * </div>
 * ```
 *
 * Build your own contents or outline from `onConvert`'s `headings`, and jump with a ref's
 * `scrollToHeading`.
 */
export const MarkdownFrame = forwardRef<MarkdownFrameHandle, MarkdownFrameProps>(function MarkdownFrame(props, ref): ReactElement {
	const { source, src, theme = "inherit", className, style, onConvert } = props;
	const fetched = useFetchedText(source === undefined ? src : undefined, props.onLoadError);
	const text = source ?? fetched ?? "";
	const result = useMemo(() => convertMarkdown(text), [text]);
	// Radio buttons outside a form are one group per document: each frame gets its own tab groups.
	const frameId = useId();
	const html = useMemo(() => result.html.replaceAll('name="md-tabs', `name="md-tabs-${frameId}-`), [result, frameId]);
	const frame = useRef<HTMLDivElement>(null);

	// The listeners are added once and read the latest props and result, so new callbacks need no re-attach.
	const latest = useRef({ props, result });
	latest.current = { props, result };
	useEffect(() => {
		const now = () => latest.current.props;
		return attachMarkdown(frame.current!, {
			getCode: (index) => latest.current.result.codeBlocks[index],
			onOpenNote: (target, link) => now().onOpenNote?.(target, link),
			onAnswer: (answer) => now().onAnswer?.(answer),
			onExamResult: (exam) => now().onExamResult?.(exam),
			onCardRated: (card) => now().onCardRated?.(card),
			onGoalChecked: (goal) => now().onGoalChecked?.(goal),
		});
	}, []);

	useImperativeHandle(
		ref,
		() => ({
			get element() {
				return frame.current;
			},
			scrollToHeading(heading) {
				const id = typeof heading === "number" ? heading : findHeading(latest.current.result.headings, heading)?.id;
				return id !== undefined && frame.current !== null && scrollToHeading(frame.current, id);
			},
		}),
		[],
	);

	// Only when the document changes, not when the host passes a new callback.
	useEffect(() => onConvert?.(result), [result]);

	// A new file starts at its top; a changing `source` (a live editor) keeps its place.
	useEffect(() => {
		if (frame.current) frame.current.scrollTop = 0;
	}, [src]);

	const isSystemDark = useSystemDark(theme === "system");
	const dataTheme = theme === "system" ? (isSystemDark ? "dark" : "light") : theme === "inherit" ? undefined : theme;

	return createElement("div", {
		ref: frame,
		className: className ? `markdown-frame markdown-theme ${className}` : "markdown-frame markdown-theme",
		style,
		"data-md-theme": dataTheme,
		"aria-label": props["aria-label"],
		role: props["aria-label"] ? "region" : undefined,
		// Lets the keyboard scroll the frame.
		tabIndex: 0,
		dangerouslySetInnerHTML: { __html: html },
	});
});

/** The text at `url`, or null while it loads, when it fails, and without a url. */
function useFetchedText(url: string | undefined, onError: ((error: unknown) => void) | undefined): string | null {
	const [text, setText] = useState<string | null>(null);
	const onErrorRef = useRef(onError);
	onErrorRef.current = onError;

	useEffect(() => {
		setText(null);
		if (!url) return;
		const controller = new AbortController();
		fetch(url, { signal: controller.signal })
			.then((response) => {
				if (!response.ok) throw new Error(`Failed to load ${url}: ${response.status} ${response.statusText}`);
				return response.text();
			})
			.then(setText, (error: unknown) => {
				if (!controller.signal.aborted) onErrorRef.current?.(error);
			});
		return () => controller.abort();
	}, [url]);

	return text;
}

const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Whether the reader asks for dark colors; false on the server and when not `enabled`. */
function useSystemDark(enabled: boolean): boolean {
	const subscribe = useCallback(
		(onChange: () => void) => {
			if (!enabled) return () => {};
			const query = matchMedia(DARK_QUERY);
			query.addEventListener("change", onChange);
			return () => query.removeEventListener("change", onChange);
		},
		[enabled],
	);
	return useSyncExternalStore(
		subscribe,
		() => enabled && matchMedia(DARK_QUERY).matches,
		() => false,
	);
}
