/**
 * Mixes `items` in an order that depends only on `seed`, so that the same markdown always gives
 * the same HTML and a live preview does not jump. The result always differs from the input order
 * when there are at least two items.
 */
export function shuffleSeeded<T>(items: readonly T[], seed: string): T[] {
	const shuffled = shuffle(items, createRandom(seed));
	const isUnchanged = shuffled.every((item, i) => item === items[i]);
	return isUnchanged ? [...items.slice(1), ...items.slice(0, 1)] : shuffled;
}

/** Fisher–Yates. `random` returns numbers from 0 up to, but not including, 1. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
	const result = [...items];
	for (let i = result.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[result[i], result[j]] = [result[j] as T, result[i] as T];
	}
	return result;
}

/** mulberry32, seeded with an FNV-1a hash of the text. */
function createRandom(seed: string): () => number {
	let state = 0x811c9dc5;
	for (let i = 0; i < seed.length; i++) {
		state = Math.imul(state ^ seed.charCodeAt(i), 0x01000193);
	}
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
