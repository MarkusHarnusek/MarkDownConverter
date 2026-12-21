import { escapeHtml, unescapeHtml } from "../../core/escape.ts";
import { ICONS } from "../../core/icons.ts";
import { mathToText, protectMath } from "./math.ts";

/**
 * `[[Page]]`, `[[Page#Heading]]` or `[[#Heading]]`, or one of them as the target of a link:
 * `[text]([[Page#Heading]])`. Inline code is matched first, to leave it alone.
 */
const NOTE_LINK_PATTERN = /`[^`]*`|\[([^\[\]]+)\]\(\[\[([^\[\]<]+)\]\]\)|\[\[([^\[\]<]+)\]\]/g;

/** A link to a heading of the same page, until linkHeadings gives it its target. */
const HEADING_LINK_PATTERN = /<a data-note-heading="([^"]*)"/g;

interface NoteLink {
	/** "" for the page the link is on. */
	page: string;
	/** "" for the top of the page. */
	heading: string;
	/** The text of the link, as markdown, or null when the author gave none. */
	label: string | null;
}

/**
 * A link to another page calls the host's global `openNote`: only the host knows where its pages
 * are. A link to a heading of the same page is finished by linkHeadings.
 */
export function renderNoteLinks(text: string): string {
	return replaceNoteLinks(text, ({ page, heading, label }) => {
		const content = label ?? escapeFully(getDefaultLabel(page, heading));
		const target = `data-note-heading="${escapeFully(heading)}"`;
		if (page === "") return `<a ${target} class="markdown-link">${content}</a>`;
		return (
			`<a href="#" data-note-page="${escapeFully(page)}"${heading && ` ${target}`} class="markdown-link markdown-note-link" ` +
			`onclick="event.preventDefault(); openNote(this)">${ICONS.note}${content}</a>`
		);
	});
}

/** Replaces note links with their text. */
export function removeNoteLinks(text: string): string {
	return replaceNoteLinks(text, ({ page, heading, label }) => label ?? getDefaultLabel(page, heading));
}

/**
 * Points the links to headings of the same page at them, once all headings are known. `findId`
 * returns the id of the heading with a text, or null; that link then stays without a target.
 */
export function linkHeadings(html: string, findId: (heading: string) => number | null): string {
	return html.replace(HEADING_LINK_PATTERN, (match, heading: string) => {
		const id = findId(unescapeHtml(heading));
		return id === null ? match : `<a href="#${id}"`;
	});
}

function replaceNoteLinks(text: string, replace: (link: NoteLink) => string): string {
	return text.replace(
		NOTE_LINK_PATTERN,
		(match, label: string | undefined, labelledTarget: string | undefined, target: string | undefined) => {
			// The text may be escaped already, and the `#` of an entity does not start a heading.
			const reference = unescapeHtml(labelledTarget ?? target ?? "");
			const [page = "", ...rest] = reference.split("#");
			const link = { page: page.trim(), heading: rest.join("#").trim(), label: label ?? null };
			return link.page || link.heading ? replace(link) : match;
		},
	);
}

function getDefaultLabel(page: string, heading: string): string {
	const { text, restore } = protectMath(page && heading ? `${page} › ${heading}` : page || heading, mathToText);
	return restore(text);
}

/** Also escapes what the inline rules that run later, and the markers of message blocks, would change. */
function escapeFully(text: string): string {
	return escapeHtml(text).replace(/[*~`:]/g, (character) => `&#${character.charCodeAt(0)};`);
}
