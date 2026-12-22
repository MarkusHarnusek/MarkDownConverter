import { SourceError } from "../source-error.ts";

/*
 * Units, and conversion between them. Every unit is a factor times base units, whose exponents
 * tell whether two units measure the same.
 */

/** Exponents of m, kg, s, A, K, mol, cd, rad and bit. */
type Dimension = readonly number[];

const DIMENSION_COUNT = 9;

interface Unit {
	factor: number;
	dimension: Dimension;
	/** Added after the factor: the zero of °C and °F is not zero kelvin. */
	offset?: number;
}

const dimension = (...exponents: number[]): Dimension => Array.from({ length: DIMENSION_COUNT }, (_, i) => exponents[i] ?? 0);

const LENGTH = dimension(1);
const MASS = dimension(0, 1);
const TIME = dimension(0, 0, 1);
const TEMPERATURE = dimension(0, 0, 0, 0, 1);
const ANGLE = dimension(0, 0, 0, 0, 0, 0, 0, 1);
const DATA = dimension(0, 0, 0, 0, 0, 0, 0, 0, 1);
const AREA = dimension(2);
const VOLUME = dimension(3);
const SPEED = dimension(1, 0, -1);
const FREQUENCY = dimension(0, 0, -1);
const ROTATION = dimension(0, 0, -1, 0, 0, 0, 0, 1);
const FORCE = dimension(1, 1, -2);
const PRESSURE = dimension(-1, 1, -2);
const ENERGY = dimension(2, 1, -2);
const POWER = dimension(2, 1, -3);

const PREFIXES: Readonly<Record<string, number>> = {
	Q: 1e30, R: 1e27, Y: 1e24, Z: 1e21, E: 1e18, P: 1e15, T: 1e12, G: 1e9, M: 1e6, k: 1e3, h: 1e2, da: 1e1,
	d: 1e-1, c: 1e-2, m: 1e-3, μ: 1e-6, u: 1e-6, n: 1e-9, p: 1e-12, f: 1e-15, a: 1e-18, z: 1e-21, y: 1e-24,
};
const BINARY_PREFIXES: Readonly<Record<string, number>> = { Ki: 2 ** 10, Mi: 2 ** 20, Gi: 2 ** 30, Ti: 2 ** 40, Pi: 2 ** 50 };

/** Units that take a prefix, such as the `k` in `km`. */
const PREFIXED_UNITS: ReadonlyMap<string, Unit> = new Map(Object.entries<Unit>({
	m: { factor: 1, dimension: LENGTH },
	g: { factor: 1e-3, dimension: MASS },
	s: { factor: 1, dimension: TIME },
	A: { factor: 1, dimension: dimension(0, 0, 0, 1) },
	K: { factor: 1, dimension: TEMPERATURE },
	mol: { factor: 1, dimension: dimension(0, 0, 0, 0, 0, 1) },
	cd: { factor: 1, dimension: dimension(0, 0, 0, 0, 0, 0, 1) },
	rad: { factor: 1, dimension: ANGLE },
	Hz: { factor: 1, dimension: FREQUENCY },
	Bq: { factor: 1, dimension: FREQUENCY },
	N: { factor: 1, dimension: FORCE },
	Pa: { factor: 1, dimension: PRESSURE },
	bar: { factor: 1e5, dimension: PRESSURE },
	J: { factor: 1, dimension: ENERGY },
	eV: { factor: 1.602176634e-19, dimension: ENERGY },
	cal: { factor: 4.184, dimension: ENERGY },
	Wh: { factor: 3600, dimension: ENERGY },
	W: { factor: 1, dimension: POWER },
	VA: { factor: 1, dimension: POWER },
	C: { factor: 1, dimension: dimension(0, 0, 1, 1) },
	Ah: { factor: 3600, dimension: dimension(0, 0, 1, 1) },
	V: { factor: 1, dimension: dimension(2, 1, -3, -1) },
	Ω: { factor: 1, dimension: dimension(2, 1, -3, -2) },
	ohm: { factor: 1, dimension: dimension(2, 1, -3, -2) },
	S: { factor: 1, dimension: dimension(-2, -1, 3, 2) },
	F: { factor: 1, dimension: dimension(-2, -1, 4, 2) },
	H: { factor: 1, dimension: dimension(2, 1, -2, -2) },
	Wb: { factor: 1, dimension: dimension(2, 1, -2, -1) },
	T: { factor: 1, dimension: dimension(0, 1, -2, -1) },
	Gy: { factor: 1, dimension: dimension(2, 0, -2) },
	Sv: { factor: 1, dimension: dimension(2, 0, -2) },
	l: { factor: 1e-3, dimension: VOLUME },
	L: { factor: 1e-3, dimension: VOLUME },
	t: { factor: 1e3, dimension: MASS },
	bit: { factor: 1, dimension: DATA },
	b: { factor: 1, dimension: DATA },
	B: { factor: 8, dimension: DATA },
}));

/** Units that never take a prefix. They are looked up first, so `min` is not milli-inch. */
const UNITS: ReadonlyMap<string, Unit> = new Map(Object.entries<Unit>({
	min: { factor: 60, dimension: TIME },
	h: { factor: 3600, dimension: TIME },
	d: { factor: 86400, dimension: TIME },
	week: { factor: 604800, dimension: TIME },
	yr: { factor: 31557600, dimension: TIME },
	"°C": { factor: 1, dimension: TEMPERATURE, offset: 273.15 },
	"°F": { factor: 5 / 9, dimension: TEMPERATURE, offset: (459.67 * 5) / 9 },
	"°": { factor: Math.PI / 180, dimension: ANGLE },
	deg: { factor: Math.PI / 180, dimension: ANGLE },
	rev: { factor: 2 * Math.PI, dimension: ANGLE },
	rpm: { factor: (2 * Math.PI) / 60, dimension: ROTATION },
	in: { factor: 0.0254, dimension: LENGTH },
	ft: { factor: 0.3048, dimension: LENGTH },
	yd: { factor: 0.9144, dimension: LENGTH },
	mi: { factor: 1609.344, dimension: LENGTH },
	nmi: { factor: 1852, dimension: LENGTH },
	Å: { factor: 1e-10, dimension: LENGTH },
	au: { factor: 149597870700, dimension: LENGTH },
	ly: { factor: 9460730472580800, dimension: LENGTH },
	a: { factor: 100, dimension: AREA },
	ha: { factor: 1e4, dimension: AREA },
	acre: { factor: 4046.8564224, dimension: AREA },
	gal: { factor: 0.003785411784, dimension: VOLUME },
	mph: { factor: 0.44704, dimension: SPEED },
	kmh: { factor: 1 / 3.6, dimension: SPEED },
	kn: { factor: 1852 / 3600, dimension: SPEED },
	lb: { factor: 0.45359237, dimension: MASS },
	oz: { factor: 0.028349523125, dimension: MASS },
	atm: { factor: 101325, dimension: PRESSURE },
	mmHg: { factor: 133.322387415, dimension: PRESSURE },
	psi: { factor: 6894.757293168, dimension: PRESSURE },
	PS: { factor: 735.49875, dimension: POWER },
	hp: { factor: 745.6998715822702, dimension: POWER },
	"%": { factor: 0.01, dimension: dimension() },
}));

const SUPERSCRIPTS: Readonly<Record<string, string>> = {
	"⁻": "-", "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9",
};

const CONVERSION_PATTERN = /^\s*([+\-−]?\s*(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+-]?\d+)?)\s*(.*?)\s*(?:->|→)\s*(.+?)\s*$/i;
const UNIT_PATTERN = /\s*([\p{L}°%]+)(?:\s*\^\s*(-?\d+)|\s*\^\s*\{(-?\d+)\}|([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)|(\d))?/uy;
const SIGNIFICANT_DIGITS = 6;
const MAX_LENGTH = 200;

/** Converts `5 km/h -> m/s`, and returns the equation as LaTeX. */
export function convertUnits(text: string): string {
	if (text.length > MAX_LENGTH) throw new SourceError("The conversion is too long.");
	const [, number, fromText, toText] = CONVERSION_PATTERN.exec(text) ?? [];
	if (number === undefined || fromText === undefined || toText === undefined) {
		throw new SourceError("Write a conversion as a number and its unit, then the other unit, such as 5 km/h -> m/s.");
	}
	const from = parseUnit(fromText);
	const to = parseUnit(toText);
	if (from.dimension.some((exponent, i) => exponent !== to.dimension[i])) {
		throw new SourceError(`${fromText} cannot be converted to ${toText}: they do not measure the same.`);
	}

	const value = Number(number.replace(",", ".").replace("−", "-").replace(/\s/g, ""));
	const result = (value * from.factor + (from.offset ?? 0) - (to.offset ?? 0)) / to.factor;
	const rounded = Number(result.toPrecision(SIGNIFICANT_DIGITS));
	// Dividing and adding leave an error far behind the point, also when the result is exact.
	const scale = Math.max(Math.abs(result), Math.abs((from.offset ?? 0) / to.factor));
	const isExact = Math.abs(rounded - result) <= 1e-12 * scale;
	return `${numberToLatex(value)}${from.latex} ${isExact ? "=" : "\\approx"} ${numberToLatex(rounded)}${to.latex}`;
}

/** Very large and small numbers as powers of ten; long ones in groups of three digits. */
export function numberToLatex(value: number): string {
	const size = Math.abs(value);
	if (value !== 0 && (size >= 1e9 || size < 1e-4)) {
		const [mantissa = "", exponent = ""] = value.toExponential().split("e");
		const factor = mantissa === "1" ? "" : mantissa === "-1" ? "-" : `${mantissa} \\cdot `;
		return `${factor}10^{${Number(exponent)}}`;
	}
	const [whole = "", decimals] = String(value).split(".");
	const grouped = size >= 1e4 ? whole.replace(/\B(?=(?:\d{3})+$)/g, "\\,") : whole;
	return decimals ? `${grouped}.${decimals}` : grouped;
}

interface ParsedUnit extends Unit {
	latex: string;
}

/** Units multiplied by a space, `*` or `·`, and divided by `/`, which counts for the unit behind it: `J/(kg K)`. */
export function parseUnit(text: string): ParsedUnit {
	let position = 0;
	const peek = () => /^\s*(.)/u.exec(text.slice(position))?.[1] ?? "";
	const skip = () => {
		position += (/^\s*./u.exec(text.slice(position))?.[0] ?? "").length;
	};

	const parseProduct = (depth: number): ParsedUnit => {
		let result = parseFactor(depth);
		for (let next = peek(); next !== "" && next !== ")"; next = peek()) {
			const isDivision = next === "/";
			if (isDivision || next === "*" || next === "·" || next === "⋅") skip();
			const factor = parseFactor(depth);
			const sign = isDivision ? -1 : 1;
			result = {
				factor: result.factor * factor.factor ** sign,
				dimension: result.dimension.map((exponent, i) => exponent + sign * (factor.dimension[i] ?? 0)),
				latex: `${result.latex}${isDivision ? "/" : "{\\cdot}"}${factor.latex}`,
			};
		}
		return result;
	};

	const parseFactor = (depth: number): ParsedUnit => {
		if (depth > 9) throw new SourceError("The unit is nested too deeply.");
		if (peek() === "(") {
			skip();
			const inner = parseProduct(depth + 1);
			if (peek() !== ")") throw new SourceError(`A ) is missing in "${text}".`);
			skip();
			return { ...inner, latex: `(${inner.latex})` };
		}
		if (peek() === "1") {
			skip();
			return { factor: 1, dimension: dimension(), latex: "1" };
		}
		UNIT_PATTERN.lastIndex = position;
		const match = UNIT_PATTERN.exec(text);
		if (!match) throw new SourceError(position < text.length ? `"${text.slice(position).trim()}" is not a unit.` : "A unit is missing.");
		position = UNIT_PATTERN.lastIndex;
		const [, written = "", plain, braced, superscript, digit] = match;
		// Ω, µ and Å exist twice in Unicode: as letters, and as signs of their own.
		const name = written.normalize("NFKC");
		const unit = findUnit(name);
		const latex = name === "ohm" ? "Ω" : name === "kmh" ? "km/h" : name.replace(/ohm$/, "Ω").replace("%", "\\%");
		const exponent = Number(plain ?? braced ?? digit ?? (superscript ? [...superscript].map((c) => SUPERSCRIPTS[c] ?? "").join("") : 1));
		if (exponent === 1) return { ...unit, latex };
		return {
			factor: unit.factor ** exponent,
			dimension: unit.dimension.map((value) => value * exponent),
			latex: `${latex}^{${exponent}}`,
		};
	};

	const unit = parseProduct(0);
	if (peek() !== "") throw new SourceError(`"${text.slice(position).trim()}" is not possible in a unit.`);
	// Degrees stand directly behind the number.
	const space = unit.latex === "°" || unit.latex === "deg" ? "" : "\\,";
	return { ...unit, latex: `${space}\\mathrm{${unit.latex === "deg" ? "°" : unit.latex}}` };
}

function findUnit(name: string): Unit {
	const unit = UNITS.get(name) ?? PREFIXED_UNITS.get(name);
	if (unit) return unit;
	for (const length of [2, 1]) {
		const prefix = name.slice(0, length);
		const base = name.slice(length);
		const prefixed = PREFIXED_UNITS.get(base);
		const factor = PREFIXES[prefix] ?? (prefixed?.dimension === DATA ? BINARY_PREFIXES[prefix] : undefined);
		if (prefixed && factor !== undefined) return { factor: prefixed.factor * factor, dimension: prefixed.dimension };
	}
	throw new SourceError(`Unknown unit "${name}".`);
}
