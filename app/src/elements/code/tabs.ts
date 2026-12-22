import type { Block } from "../../core/block-tags.ts";
import type { ConversionContext } from "../../core/conversion-context.ts";
import { CodeTracker, trimBlankLines } from "../../core/block-tags.ts";
import { escapeHtml } from "../../core/escape.ts";
import { matchFormattedCodeStart, parseCodeOptions } from "./formatted-code-block.ts";

/**
 * `#tabs` … `#tabse`: the same code in several languages, one tab each. Every `#codefs` block
 * starts a tab, named after its file or language; what follows it, such as `#out`, is part of
 * the same tab.
 *
 * The tabs are radio buttons, so they need no script: the stylesheet shows the panel after the
 * checked one, and the arrow keys move between them.
 */
export function renderTabs(block: Block, context: ConversionContext): string {
	const { tag, lines, firstLine, line } = block;
	if (tag.options !== null || tag.content !== "") {
		context.report(line, "#tabs takes nothing on its line. Each #codefs block below it becomes a tab.");
	}

	const code = new CodeTracker();
	const starts = lines.flatMap((text, i) => {
		const wasOpen = code.isOpen;
		return code.kindOf(text) === "formatted" && !wasOpen ? [i] : [];
	});

	const before = trimBlankLines({ lines: lines.slice(0, starts[0] ?? lines.length), firstLine });
	if (before.lines.length > 0) {
		context.report(before.firstLine, "Each tab starts with a #codefs block. What comes before the first one is shown above the tabs.");
	}
	const intro = before.lines.length > 0 ? context.renderBlocks(before) : "";
	if (starts.length === 0) {
		context.report(line, "This #tabs has no #codefs block. Each one becomes a tab.");
		return intro;
	}

	const name = `md-tabs${context.tabGroupCount++}`;
	const tabs = starts.map((start, i) => {
		const { file, language } = parseCodeOptions(matchFormattedCodeStart(lines[start] ?? "") ?? "");
		const label = file ?? (language || `Tab ${i + 1}`);
		const panel = context.renderBlocks(trimBlankLines({ lines: lines.slice(start, starts[i + 1]), firstLine: firstLine + start }));
		return (
			`<label class="markdown-code-tab"><input type="radio" class="markdown-code-tab-input" name="${name}"${i === 0 ? " checked" : ""} />` +
			`${escapeHtml(label)}</label><div class="markdown-code-tab-panel markdown-flow">${panel}</div>`
		);
	});
	return `${intro}<div class="markdown-code-tabs" role="radiogroup" aria-label="Code in ${starts.length} versions">${tabs.join("")}</div>`;
}
