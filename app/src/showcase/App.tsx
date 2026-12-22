import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import type { ConversionResult, Heading } from "../index.ts";
import { MarkdownFrame, type MarkdownFrameHandle } from "../react/index.ts";
import { Editor, type EditorHandle } from "./Editor.tsx";
import { InstallDialog, type InstallDialogHandle } from "./InstallDialog.tsx";
import sample from "./showcase.mdp?raw";
import { DEFAULT_SPLIT, Splitter } from "./Splitter.tsx";

const REPOSITORY = "https://github.com/MarkusHarnusek/MarkDownConverter";
const NARROW = "(max-width: 52rem)";

type View = "source" | "preview";

export function App() {
	const [source, setSource] = useState(sample);
	// Typing stays quick in a long document: the preview catches up when the browser is free.
	const shown = useDeferredValue(source);
	const [result, setResult] = useState<ConversionResult | null>(null);
	const [split, setSplit] = useState(() => Number(readSetting("split")) || DEFAULT_SPLIT);
	const [view, setView] = useState<View>("preview");
	const isNarrow = useMedia(NARROW);
	const [isDark, toggleTheme] = useTheme();

	const editor = useRef<EditorHandle>(null);
	const frame = useRef<MarkdownFrameHandle>(null);
	const install = useRef<InstallDialogHandle>(null);

	useEffect(() => saveSetting("split", String(split)), [split]);

	const headingLines = useMemo(() => (result ? findHeadingLines(shown, result.headings) : []), [shown, result]);
	const sections = result?.headings.filter((heading) => heading.level <= 2) ?? [];
	const issues = result?.issues ?? [];

	// On a narrow screen the pane may be hidden: it is shown at once (flushSync), so that it can scroll.
	const showLine = (line: number) => {
		if (isNarrow) flushSync(() => setView("source"));
		editor.current?.goToLine(line);
	};

	// Scrolls the preview frame and the editor, each inside its own pane: the page never moves.
	const showSection = (heading: Heading) => {
		document.getElementById("contents")?.hidePopover();
		if (isNarrow) flushSync(() => setView("preview"));
		frame.current?.scrollToHeading(heading.id);
		const line = headingLines[heading.id];
		if (!isNarrow && line) editor.current?.goToLine(line);
	};

	return (
		<div className="app" data-view={view}>
			<header className="topbar">
				<div className="brand">
					<h1 className="wordmark">Markdown Converter</h1>
				</div>

				<div className="switch" role="group" aria-label="Show">
					<button type="button" aria-pressed={view === "source"} onClick={() => setView("source")}>
						Edit
					</button>
					<button type="button" aria-pressed={view === "preview"} onClick={() => setView("preview")}>
						Preview
					</button>
				</div>

				<nav className="tools" aria-label="Showcase">
					<button type="button" className="tool" popoverTarget="contents">
						Contents
					</button>
					<button type="button" className="tool" onClick={() => install.current?.open()}>
						Install
					</button>
					<a className="tool" href={REPOSITORY}>
						GitHub
					</a>
					<button type="button" className="tool tool-icon" onClick={toggleTheme} aria-label={isDark ? "Use the light theme" : "Use the dark theme"}>
						{isDark ? <SunIcon /> : <MoonIcon />}
					</button>
				</nav>
			</header>

			<nav id="contents" className="contents" popover="auto" aria-label="Contents">
				<ol>
					{sections.map((heading) => (
						<li key={heading.id} data-level={heading.level}>
							<button type="button" onClick={() => showSection(heading)}>
								{heading.text}
							</button>
						</li>
					))}
				</ol>
			</nav>

			<main className="workspace" style={{ "--split": `${split}%` } as CSSProperties}>
				<section className="pane source" aria-label="Source">
					<div className="pane-head">
						<span className="file">showcase.mdp</span>
						{source !== sample && (
							<button type="button" className="ink-button" onClick={() => setSource(sample)}>
								Restore the sample
							</button>
						)}
					</div>
					<div className="editor-wrap">
						<Editor ref={editor} value={source} onChange={setSource} />
					</div>
					<Problems issues={issues} onShow={showLine} />
				</section>

				<Splitter value={split} onChange={setSplit} />

				<section className="pane preview" aria-label="Preview">
					<MarkdownFrame
						ref={frame}
						source={shown}
						className="preview-frame"
						onConvert={setResult}
					/>
				</section>
			</main>

			<InstallDialog ref={install} />
		</div>
	);
}

/** What is wrong in the source, each with a button that selects its line. */
function Problems({ issues, onShow }: { issues: ConversionResult["issues"]; onShow(line: number): void }) {
	if (issues.length === 0) return <p className="problems problems-none">No problems in the source.</p>;
	return (
		<details className="problems">
			<summary>{issues.length === 1 ? "1 problem in the source" : `${issues.length} problems in the source`}</summary>
			<ul>
				{issues.map((issue, i) => (
					<li key={i}>
						<button type="button" onClick={() => onShow(issue.line)}>
							<span className="problem-line">Line {issue.line}</span> {issue.message}
						</button>
					</li>
				))}
			</ul>
		</details>
	);
}

/**
 * The source line of each heading, by its id, or 0 when it is not found. Headings are matched in
 * order by level and text, so that two headings with the same text find their own lines.
 */
function findHeadingLines(source: string, headings: readonly Heading[]): number[] {
	const simplify = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
	const lines = source.split("\n");
	let from = 0;
	return headings.map(({ level, text }) => {
		const prefix = `${"#".repeat(level)} `;
		const wanted = simplify(text);
		const index = lines.findIndex((line, i) => i >= from && line.startsWith(prefix) && simplify(line.slice(prefix.length)) === wanted);
		if (index === -1) return 0;
		from = index + 1;
		return index + 1;
	});
}

function useMedia(query: string): boolean {
	const subscribe = useCallback(
		(onChange: () => void) => {
			const list = matchMedia(query);
			list.addEventListener("change", onChange);
			return () => list.removeEventListener("change", onChange);
		},
		[query],
	);
	return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
}

/** The `dark-mode` class on <html>, which index.html sets before the first paint. */
function useTheme(): [boolean, () => void] {
	const [isDark, setDark] = useState(() => document.documentElement.classList.contains("dark-mode"));
	const toggle = () => {
		const next = !isDark;
		document.documentElement.classList.toggle("dark-mode", next);
		saveSetting("theme", next ? "dark" : "light");
		setDark(next);
	};
	return [isDark, toggle];
}

function SunIcon() {
	return (
		<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
			<circle cx="12" cy="12" r="4" />
			<path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
		</svg>
	);
}

function MoonIcon() {
	return (
		<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
			<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
		</svg>
	);
}

/** Storage may be blocked, in an embedded frame for example: the page then only forgets its settings. */
function readSetting(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

function saveSetting(key: string, value: string): void {
	try {
		localStorage.setItem(key, value);
	} catch {
		// Not saved
	}
}
