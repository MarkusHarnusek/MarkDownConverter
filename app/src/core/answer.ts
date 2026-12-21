/*
 * Typed answers, as authors write them in `{{…}}` and `#input(…)`: alternatives separated by `;`,
 * and an optional tolerance on numbers, such as `42±0.5` or `3.3 +- 5%`.
 */

const TOLERANCE_PATTERN = /^(.+?)\s*(?:±|\+\/?-)\s*(\d+(?:[.,]\d+)?)\s*(%?)$/;
const DECIMAL_PATTERN = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)(e[+-]?\d+)?$/i;
const HEX_PATTERN = /^0x[\da-f]+$/i;
const BINARY_PATTERN = /^0b[01]+$/i;

export function splitAlternatives(accepted: string): string[] {
	const alternatives = accepted
		.split(";")
		.map((answer) => answer.trim())
		.filter((answer) => answer !== "");
	// The answer may be the semicolon itself.
	return alternatives.length > 0 ? alternatives : [accepted.trim()];
}

/** The answer to show to the reader: the first alternative, without its tolerance. */
export function getMainAnswer(accepted: string): string {
	const [answer = ""] = splitAlternatives(accepted);
	return TOLERANCE_PATTERN.exec(answer)?.[1] ?? answer;
}

/**
 * Whether `given` is one of the accepted answers. Numbers are compared by value, in the notation
 * they are written in: `0x10` does not match `16`. Text ignores case and extra spaces; with
 * `isCode`, case counts and the spaces around operators do not.
 */
export function matchesAnswer(given: string, accepted: string, isCode = false): boolean {
	return splitAlternatives(accepted).some((answer) => matchesOne(given.trim(), answer, isCode));
}

function matchesOne(given: string, answer: string, isCode: boolean): boolean {
	const normalize = isCode ? normalizeCode : normalizeText;
	if (normalize(given) === normalize(answer)) return true;

	const [, base, amount = "", percent] = TOLERANCE_PATTERN.exec(answer) ?? [];
	const expected = parseNumber(base ?? answer);
	const actual = parseNumber(given);
	if (!expected || !actual || expected.notation !== actual.notation) return false;

	let tolerance = base === undefined ? 0 : (parseNumber(amount)?.value ?? 0);
	if (percent) tolerance *= Math.abs(expected.value) / 100;
	// 0.1 + 0.2 is not 0.3: allow for rounding.
	const rounding = 1e-9 * Math.max(1, Math.abs(expected.value));
	return Math.abs(actual.value - expected.value) <= tolerance + Math.min(rounding, Math.abs(expected.value) * 1e-6);
}

function parseNumber(text: string): { value: number; notation: "decimal" | "hex" | "binary" } | null {
	const trimmed = text.trim();
	// A decimal comma is as good as a point.
	if (DECIMAL_PATTERN.test(trimmed)) return { value: Number(trimmed.replace(",", ".")), notation: "decimal" };
	if (HEX_PATTERN.test(trimmed)) return { value: Number(trimmed), notation: "hex" };
	if (BINARY_PATTERN.test(trimmed)) return { value: Number(trimmed), notation: "binary" };
	return null;
}

function normalizeText(text: string): string {
	return text.normalize("NFC").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim().toLowerCase();
}

function normalizeCode(text: string): string {
	return text.replace(/\s+/g, " ").replace(/ ?([^\w ]) ?/g, "$1").trim();
}
