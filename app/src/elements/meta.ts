import type { DocumentMeta, MetaIssue, MetaResult } from "../types/index.ts";

const META_OPEN = "#meta";
const META_CLOSE = "#metae";

const REQUIRED_FIELDS = ["title", "subject"] as const;
const TEXT_FIELDS = ["title", "subject", "topic", "description", "author"] as const;
const DATE_FIELDS = ["created", "updated", "exam"] as const;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DIFFICULTY_PATTERN = /^[1-5]$/;
const LANGUAGE_PATTERN = /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i;

/** A meta section, and where the markdown after it begins. */
export interface MetaSection extends MetaResult {
	/** Index in the source of the first character after the section; 0 when there is none. */
	bodyStart: number;
}

/**
 * Reads the meta data of a file without converting it. Only the lines of the section are
 * looked at, so it stays fast on long files.
 */
export function readMeta(md: string): MetaResult {
	const { meta, issues } = splitMeta(md);
	return { meta, issues };
}

/**
 * Reads the `#meta` … `#metae` section, which must start on the first line. One blank line
 * after `#metae` belongs to the section. An unclosed section is not a section: its lines stay
 * part of the markdown.
 */
export function splitMeta(md: string): MetaSection {
	let position = 0;
	const nextLine = (): string | null => {
		if (position >= md.length) return null;
		const newline = md.indexOf("\n", position);
		const end = newline === -1 ? md.length : newline;
		const line = md.slice(position, end);
		position = end + 1;
		return line;
	};

	// trim also removes a byte order mark and the \r of a Windows line ending.
	if (nextLine()?.trim() !== META_OPEN) {
		return { meta: null, issues: [], bodyStart: 0 };
	}

	const lines: string[] = [];
	for (let line = nextLine(); line !== null; line = nextLine()) {
		if (line.trim() === META_CLOSE) {
			const sectionEnd = position;
			const hasBlankLine = nextLine()?.trim() === "";
			return { ...parseFields(lines), bodyStart: hasBlankLine ? position : sectionEnd };
		}
		lines.push(line);
	}

	const issue = { field: null, message: `The ${META_OPEN} section has no ${META_CLOSE} line.` };
	return { meta: null, issues: [issue], bodyStart: 0 };
}

/** Each line is `name: value`, split at the first colon, so a value may contain colons. */
function parseFields(lines: readonly string[]): MetaResult {
	const issues: MetaIssue[] = [];
	const fields = new Map<string, string>();

	for (const line of lines) {
		if (line.trim() === "") continue;

		const colon = line.indexOf(":");
		const name = line.slice(0, colon).trim();
		if (colon === -1 || name === "") {
			issues.push({ field: null, message: `Not a "name: value" line: "${line.trim()}"` });
			continue;
		}
		if (fields.has(name)) {
			issues.push({ field: name, message: `"${name}" is set more than once; the last value is used.` });
		}
		fields.set(name, line.slice(colon + 1).trim());
	}

	/** Removes a field and returns its value; an empty value counts as not set. */
	const take = (name: string): string | undefined => {
		const value = fields.get(name);
		fields.delete(name);
		return value || undefined;
	};
	const invalid = (name: string, value: string, expected: string): void => {
		issues.push({ field: name, message: `"${name}" must be ${expected}, not "${value}".` });
	};

	const meta: DocumentMeta = { tags: [], extra: {} };

	for (const name of TEXT_FIELDS) {
		const value = take(name);
		if (value !== undefined) meta[name] = value;
	}
	for (const name of REQUIRED_FIELDS) {
		if (meta[name] === undefined) {
			issues.push({ field: name, message: `"${name}" is required.` });
		}
	}

	meta.tags = (take("tags") ?? "")
		.split(",")
		.map((tag) => tag.trim())
		.filter((tag) => tag !== "");

	const language = take("language");
	if (language !== undefined) {
		if (LANGUAGE_PATTERN.test(language)) meta.language = language;
		else invalid("language", language, "a language code, such as en");
	}

	for (const name of DATE_FIELDS) {
		const value = take(name);
		if (value === undefined) continue;
		if (isDate(value)) meta[name] = value;
		else invalid(name, value, "a date as YYYY-MM-DD");
	}

	const difficulty = take("difficulty");
	if (difficulty !== undefined) {
		if (DIFFICULTY_PATTERN.test(difficulty)) meta.difficulty = Number(difficulty);
		else invalid("difficulty", difficulty, "a whole number from 1 to 5");
	}

	// Whatever was not taken is unknown.
	meta.extra = Object.fromEntries(fields);

	return { meta, issues };
}

/** Whether `value` is `YYYY-MM-DD` and names a day that exists. */
function isDate(value: string): boolean {
	if (!DATE_PATTERN.test(value)) return false;
	const date = new Date(`${value}T00:00:00Z`);
	// Date rolls 2027-02-30 over into March, so compare it with what was written.
	return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}
