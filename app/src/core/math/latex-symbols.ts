/**
 * What a piece of a formula is, which decides the space around it: a variable or number, a function
 * such as sin, a large operator, a binary operator, a relation, a bracket, brackets with their
 * content, or a comma.
 */
export type AtomType = "ord" | "op" | "big" | "bin" | "rel" | "open" | "close" | "fenced" | "punct" | "space";

export type MathSymbol = readonly [character: string, type: AtomType];

const GREEK =
	"alpha α beta β gamma γ delta δ epsilon ϵ varepsilon ε zeta ζ eta η theta θ vartheta ϑ iota ι kappa κ lambda λ mu μ nu ν xi ξ omicron ο pi π varpi ϖ rho ρ varrho ϱ sigma σ varsigma ς tau τ upsilon υ phi ϕ varphi φ chi χ psi ψ omega ω " +
	"Gamma Γ Delta Δ Theta Θ Lambda Λ Xi Ξ Pi Π Sigma Σ Upsilon Υ Phi Φ Psi Ψ Omega Ω";

const LETTERS =
	"infty ∞ partial ∂ nabla ∇ forall ∀ exists ∃ nexists ∄ emptyset ∅ varnothing ∅ hbar ℏ ell ℓ Re ℜ Im ℑ aleph ℵ angle ∠ measuredangle ∡ triangle △ square □ top ⊤ bot ⊥ degree ° prime ′ dots … ldots … cdots ⋯ vdots ⋮ ddots ⋱ checkmark ✓ imath ı jmath ȷ complement ∁";

const BINARY =
	"pm ± mp ∓ times × div ÷ cdot ⋅ ast ∗ star ⋆ circ ∘ bullet ∙ oplus ⊕ ominus ⊖ otimes ⊗ odot ⊙ cup ∪ cap ∩ uplus ⊎ sqcup ⊔ sqcap ⊓ setminus ∖ wedge ∧ land ∧ vee ∨ lor ∨ dagger †";

const RELATIONS =
	"le ≤ leq ≤ leqslant ≤ ge ≥ geq ≥ geqslant ≥ ne ≠ neq ≠ equiv ≡ approx ≈ sim ∼ simeq ≃ cong ≅ propto ∝ ll ≪ gg ≫ prec ≺ succ ≻ in ∈ notin ∉ ni ∋ subset ⊂ supset ⊃ subseteq ⊆ supseteq ⊇ subsetneq ⊊ parallel ∥ nparallel ∦ perp ⊥ mid ∣ nmid ∤ vdash ⊢ models ⊨ coloneqq ≔ therefore ∴ because ∵ " +
	"to → rightarrow → gets ← leftarrow ← leftrightarrow ↔ Rightarrow ⇒ Leftarrow ⇐ Leftrightarrow ⇔ implies ⟹ impliedby ⟸ iff ⟺ longrightarrow ⟶ longleftarrow ⟵ longleftrightarrow ⟷ Longrightarrow ⟹ mapsto ↦ longmapsto ⟼ uparrow ↑ downarrow ↓ updownarrow ↕ Uparrow ⇑ Downarrow ⇓ nearrow ↗ searrow ↘ swarrow ↙ nwarrow ↖ hookrightarrow ↪ rightharpoonup ⇀ rightleftharpoons ⇌ leftrightharpoons ⇋";

const LARGE_OPERATORS =
	"sum ∑ prod ∏ coprod ∐ int ∫ iint ∬ iiint ∭ oint ∮ bigcup ⋃ bigcap ⋂ bigoplus ⨁ bigotimes ⨂ bigwedge ⋀ bigvee ⋁";

function readSymbols(list: string, type: AtomType): [name: string, symbol: MathSymbol][] {
	return [...list.matchAll(/(\S+) (\S+)/g)].map(([, name = "", character = ""]) => [name, [character, type]]);
}

/** Commands that stand for one character, without their backslash. */
export const SYMBOLS: ReadonlyMap<string, MathSymbol> = new Map([
	...readSymbols(GREEK, "ord"),
	...readSymbols(LETTERS, "ord"),
	...readSymbols(BINARY, "bin"),
	...readSymbols(RELATIONS, "rel"),
	...readSymbols(LARGE_OPERATORS, "big"),
	...readSymbols("lnot ¬ neg ¬", "ord"),
	...readSymbols("colon :", "punct"),
]);

/** The characters above typed directly, such as `≤`, and those on the keyboard. */
export const CHARACTERS: ReadonlyMap<string, MathSymbol> = new Map<string, MathSymbol>([
	...[...SYMBOLS.values()].map((symbol): [string, MathSymbol] => [symbol[0], symbol]),
	["+", ["+", "bin"]],
	["-", ["−", "bin"]],
	["−", ["−", "bin"]],
	["*", ["∗", "bin"]],
	["·", ["⋅", "bin"]],
	["=", ["=", "rel"]],
	["<", ["<", "rel"]],
	[">", [">", "rel"]],
	[":", [":", "rel"]],
	[",", [",", "punct"]],
	[";", [";", "punct"]],
	["(", ["(", "open"]],
	["[", ["[", "open"]],
	[")", [")", "close"]],
	["]", ["]", "close"]],
	["!", ["!", "close"]],
]);

/** Functions, set upright. The second list puts what is below them under their name. */
export const FUNCTIONS: ReadonlySet<string> = new Set(
	"sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth exp ln log lg arg deg dim hom ker".split(" "),
);
export const LIMIT_FUNCTIONS: ReadonlySet<string> = new Set("lim limsup liminf max min sup inf det gcd Pr".split(" "));

/** What can follow `\left`, `\right` and `\big`. */
export const DELIMITERS: ReadonlyMap<string, string> = new Map([
	...["(", ")", "[", "]", "|", "/"].map((character): [string, string] => [character, character]),
	[".", ""],
	["<", "⟨"],
	[">", "⟩"],
	["\\{", "{"],
	["\\}", "}"],
	["\\|", "‖"],
	["\\lbrace", "{"],
	["\\rbrace", "}"],
	["\\vert", "|"],
	["\\lvert", "|"],
	["\\rvert", "|"],
	["\\Vert", "‖"],
	["\\lVert", "‖"],
	["\\rVert", "‖"],
	["\\langle", "⟨"],
	["\\rangle", "⟩"],
	["\\lfloor", "⌊"],
	["\\rfloor", "⌋"],
	["\\lceil", "⌈"],
	["\\rceil", "⌉"],
	["\\backslash", "\\"],
	["\\uparrow", "↑"],
	["\\downarrow", "↓"],
]);

/** Those of them that are also commands of their own. */
export const BRACKETS: ReadonlyMap<string, AtomType> = new Map([
	...["{", "lbrace", "lvert", "lVert", "langle", "lfloor", "lceil"].map((name): [string, AtomType] => [name, "open"]),
	...["}", "rbrace", "rvert", "rVert", "rangle", "rfloor", "rceil"].map((name): [string, AtomType] => [name, "close"]),
	...["|", "vert", "Vert", "backslash"].map((name): [string, AtomType] => [name, "ord"]),
]);

/** Spaces, in em. */
export const SPACES: ReadonlyMap<string, number> = new Map([
	[",", 0.1667],
	["thinspace", 0.1667],
	[":", 0.2222],
	[">", 0.2222],
	[";", 0.2778],
	["!", -0.1667],
	[" ", 0.25],
	["enspace", 0.5],
	["quad", 1],
	["qquad", 2],
]);

/** A mark above or below. The wide ones stretch over what they mark. */
export interface Accent {
	mark: string;
	isWide?: boolean;
	isBelow?: boolean;
}

export const ACCENTS: ReadonlyMap<string, Accent> = new Map<string, Accent>([
	["hat", { mark: "ˆ" }],
	["check", { mark: "ˇ" }],
	["tilde", { mark: "˜" }],
	["bar", { mark: "‾" }],
	["vec", { mark: "→" }],
	["dot", { mark: "˙" }],
	["ddot", { mark: "¨" }],
	["acute", { mark: "´" }],
	["grave", { mark: "`" }],
	["breve", { mark: "˘" }],
	["widehat", { mark: "ˆ" }],
	["widetilde", { mark: "˜" }],
	["overrightarrow", { mark: "→", isWide: true }],
	["overleftarrow", { mark: "←", isWide: true }],
	["overbrace", { mark: "⏞", isWide: true }],
	["underbrace", { mark: "⏟", isWide: true, isBelow: true }],
]);

/** Arrows that stretch to the text above them. */
export const STRETCHY_ARROWS: ReadonlyMap<string, string> = new Map([
	["xrightarrow", "→"],
	["xleftarrow", "←"],
	["xleftrightarrow", "↔"],
	["xrightleftharpoons", "⇌"],
]);

/* === Alphabets === */

export type MathFont = "italic" | "normal" | "bold" | "bold-italic" | "double-struck" | "script" | "fraktur" | "sans" | "mono";

/** The commands that choose an alphabet for the letters in their argument. */
export const FONT_COMMANDS: ReadonlyMap<string, MathFont> = new Map<string, MathFont>([
	["mathrm", "normal"],
	["mathnormal", "italic"],
	["mathit", "italic"],
	["mathbf", "bold"],
	["boldsymbol", "bold-italic"],
	["bm", "bold-italic"],
	["mathbb", "double-struck"],
	["mathcal", "script"],
	["mathscr", "script"],
	["mathfrak", "fraktur"],
	["mathsf", "sans"],
	["mathtt", "mono"],
]);

/** The code points of the first letter or digit in Unicode's mathematical alphabets. */
interface Alphabet {
	latin: number;
	digit?: number;
	upperGreek?: number;
	lowerGreek?: number;
}

const ALPHABETS: Readonly<Partial<Record<MathFont, Alphabet>>> = {
	bold: { latin: 0x1d400, digit: 0x1d7ce, upperGreek: 0x1d6a8, lowerGreek: 0x1d6c2 },
	"bold-italic": { latin: 0x1d468, digit: 0x1d7ce, upperGreek: 0x1d71c, lowerGreek: 0x1d736 },
	"double-struck": { latin: 0x1d538, digit: 0x1d7d8 },
	script: { latin: 0x1d49c },
	fraktur: { latin: 0x1d504 },
	sans: { latin: 0x1d5a0, digit: 0x1d7e2 },
	mono: { latin: 0x1d670, digit: 0x1d7f6 },
};

/** Letters that Unicode had before those alphabets, and left out of them. */
const EXCEPTIONS: Readonly<Partial<Record<MathFont, Readonly<Record<string, string>>>>> = {
	"double-struck": { C: "ℂ", H: "ℍ", N: "ℕ", P: "ℙ", Q: "ℚ", R: "ℝ", Z: "ℤ" },
	script: { B: "ℬ", E: "ℰ", F: "ℱ", H: "ℋ", I: "ℐ", L: "ℒ", M: "ℳ", R: "ℛ", e: "ℯ", g: "ℊ", o: "ℴ" },
	fraktur: { C: "ℭ", H: "ℌ", I: "ℑ", R: "ℜ", Z: "ℨ" },
};

/** The character in another alphabet, or unchanged when that has none for it. */
export function toAlphabet(character: string, font: MathFont): string {
	const alphabet = ALPHABETS[font];
	if (!alphabet) return character;
	const exception = EXCEPTIONS[font]?.[character];
	if (exception) return exception;

	const shift = (first: string, start: number | undefined) =>
		start === undefined ? character : String.fromCodePoint(start + character.charCodeAt(0) - first.charCodeAt(0));
	if (/^[A-Z]$/.test(character)) return shift("A", alphabet.latin);
	if (/^[a-z]$/.test(character)) return shift("a", alphabet.latin + 26);
	if (/^\d$/.test(character)) return shift("0", alphabet.digit);
	if (/^[Α-Ω]$/.test(character)) return shift("Α", alphabet.upperGreek);
	if (/^[α-ω]$/.test(character)) return shift("α", alphabet.lowerGreek);
	return character;
}
