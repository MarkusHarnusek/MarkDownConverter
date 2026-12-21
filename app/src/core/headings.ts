import type { Heading } from "../types/index.ts";
import { toPlainText } from "./plain-text.ts";

/**
 * The first heading with this text, or null: what `[[Page#Heading]]` points to. Upper and lower
 * case, extra spaces and markdown make no difference.
 */
export function findHeading(headings: readonly Heading[], text: string): Heading | null {
	const wanted = normalize(text);
	return headings.find((heading) => normalize(heading.text) === wanted) ?? null;
}

function normalize(text: string): string {
	return toPlainText(text).normalize("NFC").replace(/\s+/g, " ").toLowerCase();
}
