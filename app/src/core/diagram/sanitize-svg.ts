import { escapeHtml, unescapeHtml } from "../escape.ts";
import { SourceError } from "../source-error.ts";

/*
 * SVG from a note is not trusted: it can hold scripts, load files and cover the page. So nothing is
 * passed through. The source is read piece by piece, and written again from what is on these lists.
 * What is not on them is left out, whatever it is.
 */

const toMap = (names: string): ReadonlyMap<string, string> => new Map(names.split(" ").map((name) => [name.toLowerCase(), name]));

/** Shapes, text, and what they refer to. No scripts, styles, links, images, animations or HTML. */
const ELEMENTS = toMap(
	"svg g defs symbol use title desc path rect circle ellipse line polyline polygon text tspan textPath marker linearGradient radialGradient stop clipPath mask pattern",
);
/** Only these can hold text. */
const TEXT_ELEMENTS: ReadonlySet<string> = new Set(["title", "desc", "text", "tspan", "textPath"]);

const ATTRIBUTES = toMap(
	"viewBox width height x y x1 y1 x2 y2 cx cy r rx ry fx fy d points dx dy rotate offset pathLength textLength lengthAdjust startOffset " +
		"preserveAspectRatio transform gradientTransform gradientUnits spreadMethod patternUnits patternContentUnits patternTransform clipPathUnits " +
		"maskUnits maskContentUnits markerWidth markerHeight markerUnits refX refY orient id href " +
		"fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset " +
		"stroke-miterlimit color opacity stop-color stop-opacity clip-path clip-rule mask marker-start marker-mid marker-end font-family font-size " +
		"font-weight font-style text-anchor dominant-baseline alignment-baseline letter-spacing text-decoration paint-order vector-effect " +
		"visibility display",
);
/** The functions a value may call, besides a `url(#…)` to a part of the same drawing. */
const FUNCTIONS: ReadonlySet<string> = new Set(
	"rgb rgba hsl hsla hwb lab lch oklab oklch color-mix var calc translate rotate scale skewx skewy matrix".split(" "),
);

/** HTML elements that have no end tag, so there is nothing in them to leave out. */
const VOID_PATTERN = /^(?:br|hr|img|input|link|meta|source|embed|wbr)$/i;

const TOKEN_PATTERN = /<!--[^]*?(?:-->|$)|<!\[CDATA\[[^]*?(?:\]\]>|$)|<[?!][^>]*(?:>|$)|<(\/?)([a-zA-Z][\w:.-]*)((?:"[^"]*"|'[^']*'|[^"'>])*)>|[^<]+|</g;
const ATTRIBUTE_PATTERN = /([^\s=/"'<>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
const REFERENCE_PATTERN = /^url\(\s*["']?#([\w.-]+)["']?\s*\)$/;
const MAX_LENGTH = 200_000;

export interface SanitizedSvg {
	/** The content of the `<svg>` element, on one line. */
	content: string;
	/** Attributes of the `<svg>` element, starting with a space. */
	attributes: string;
	/** Its `<title>`, as plain text. */
	title: string;
	/** Names of what was left out, once each. */
	removed: string[];
}

/** `idPrefix` keeps the ids of a drawing apart from those of the page and of other drawings. */
export function sanitizeSvg(source: string, idPrefix: string): SanitizedSvg {
	if (source.length > MAX_LENGTH) throw new SourceError("The SVG is too long.");
	const removed = new Set<string>();
	const open: string[] = [];
	/** Inside an element that is left out, with everything in it: its name, and how deep. */
	let skipped: { name: string; depth: number } | null = null;
	let root: string | null = null;
	let isDone = false;
	let content = "";
	let title = "";

	for (const [token, slash, writtenName, rawAttributes = ""] of source.matchAll(TOKEN_PATTERN)) {
		if (isDone) break;
		if (writtenName === undefined) {
			if (skipped || token.startsWith("<")) continue;
			const parent = open.at(-1);
			if (parent === undefined || !TEXT_ELEMENTS.has(parent)) continue;
			const text = unescapeHtml(token).replace(/\s+/g, " ");
			if (parent === "title" && open.length === 2) title += text;
			content += escapeHtml(text);
			continue;
		}

		const isSelfClosing = rawAttributes.trimEnd().endsWith("/");
		if (skipped) {
			if (writtenName.toLowerCase() !== skipped.name || isSelfClosing) continue;
			skipped.depth += slash ? -1 : 1;
			if (skipped.depth === 0) skipped = null;
			continue;
		}

		const name = ELEMENTS.get(writtenName.toLowerCase());
		if (slash) {
			// Closes what is still open inside it too. An end without a start is left out.
			const start = name ? open.lastIndexOf(name) : -1;
			if (start === -1) continue;
			for (const inner of open.splice(start).reverse()) if (open.length > 0 || inner !== "svg") content += `</${inner}>`;
			isDone = open.length === 0;
			continue;
		}

		const parent = open.at(-1);
		const isInPlainText = parent === "title" || parent === "desc";
		if (!name || isInPlainText || (root === null && name !== "svg")) {
			removed.add(`<${writtenName}>`);
			if (!isSelfClosing && !VOID_PATTERN.test(writtenName)) skipped = { name: writtenName.toLowerCase(), depth: 1 };
			continue;
		}
		const attributes = readAttributes(rawAttributes, idPrefix, removed);
		if (root === null) {
			root = attributes;
			if (isSelfClosing) isDone = true;
			else open.push(name);
		} else {
			content += `<${name}${attributes}>`;
			if (isSelfClosing) content += `</${name}>`;
			else open.push(name);
		}
	}

	if (root === null) throw new SourceError("There is no <svg> element here.");
	for (const name of open.slice(1).reverse()) content += `</${name}>`;
	return { content, attributes: root, title: title.trim(), removed: [...removed] };
}

function readAttributes(source: string, idPrefix: string, removed: Set<string>): string {
	const attributes = new Map<string, string>();
	const add = (writtenName: string, writtenValue: string): void => {
		const name = ATTRIBUTES.get(writtenName.toLowerCase().replace(/^xlink:/, ""));
		const value = name ? cleanValue(name, unescapeHtml(writtenValue).trim(), idPrefix) : null;
		if (name && value !== null) attributes.set(name, value);
		// These change nothing in a page, so they are not worth a message.
		else if (!/^(?:xmlns|version$|xml:|class$|baseprofile$)/i.test(writtenName)) removed.add(writtenName);
	};

	for (const [, name = "", double, single, bare] of source.matchAll(ATTRIBUTE_PATTERN)) {
		const value = double ?? single ?? bare ?? "";
		if (name.toLowerCase() !== "style") add(name, value);
		else {
			// The declarations of a style are also attributes in SVG.
			for (const declaration of unescapeHtml(value).split(";")) {
				const [, property, setting] = /^\s*([\w-]+)\s*:\s*(.+?)\s*$/.exec(declaration) ?? [];
				if (property && setting) add(property, setting);
			}
		}
	}
	return [...attributes].map(([name, value]) => ` ${name}="${escapeHtml(value)}"`).join("");
}

/** The value, with its references renamed, or null when it could load or run something. */
function cleanValue(name: string, value: string, idPrefix: string): string | null {
	if (name === "id") return /^[\w.-]+$/.test(value) ? idPrefix + value : null;
	if (name === "href") return /^#[\w.-]+$/.test(value) ? `#${idPrefix}${value.slice(1)}` : null;
	const reference = REFERENCE_PATTERN.exec(value)?.[1];
	if (reference) return `url(#${idPrefix}${reference})`;
	// A backslash can spell a function in a way that is not recognized here.
	if (/[\\<>{}@]/.test(value)) return null;
	for (const [, called = ""] of value.matchAll(/([\w-]*)\s*\(/g)) if (!FUNCTIONS.has(called.toLowerCase())) return null;
	return value.replace(/\s+/g, " ");
}
