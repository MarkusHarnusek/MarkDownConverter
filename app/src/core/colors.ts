/**
 * The named colors of tags (`#badge`) and highlights (`==text=={red}`). Each is a pair of `--md-…`
 * tokens in markdown-styles.css, chosen for both themes: `--md-color-<name>` for colored text on
 * its tint, and `--md-mark-<name>` for a highlight behind the text color. Both keep 4.5:1.
 * Custom colors are not taken, since their contrast cannot be checked.
 */
export const COLOR_NAMES = ["gray", "red", "orange", "yellow", "green", "blue", "purple", "pink"] as const;

export type ColorName = (typeof COLOR_NAMES)[number];

const COLORS: ReadonlySet<string> = new Set(COLOR_NAMES);

/** The color with a name, or `fallback` and what is wrong with the name. */
export function findColor(name: string, fallback: ColorName): { color: ColorName; problem: string | null } {
	const key = name.trim().toLowerCase();
	if (COLORS.has(key)) return { color: key as ColorName, problem: null };
	const reason = /^#|^rgb|^hsl/.test(key) ? "Custom colors are not possible, since their contrast cannot be checked" : `There is no color "${name.trim()}"`;
	return { color: fallback, problem: `${reason}. Use one of ${COLOR_NAMES.join(", ")}.` };
}

export function colorClass(color: ColorName): string {
	return `markdown-color-${color}`;
}
