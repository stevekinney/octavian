import { createSeededRandom } from 'octavian';

/** Returns a number in `[0, 1)`, like `Math.random`. */
export type Random = () => number;

function stringToSeed(seed: string): number {
	let hash = 0x811c9dc5;
	for (let index = 0; index < seed.length; index++) {
		hash ^= seed.charCodeAt(index);
		hash = Math.imul(hash, 0x01000193);
	}
	return hash >>> 0;
}

/** A repeatable source for a `?seed=` address, or `Math.random` without one. */
export function randomFrom(seed: string | null): Random {
	return seed ? createSeededRandom(stringToSeed(seed)) : Math.random;
}

/** One item, every one equally likely. Returns `null` from an empty list. */
export function pickOne<Item>(items: readonly Item[], random: Random): Item | null {
	if (items.length === 0) return null;
	return items[Math.min(items.length - 1, Math.floor(random() * items.length))] ?? null;
}

/** A shuffled copy (Fisher–Yates). */
export function shuffle<Item>(items: readonly Item[], random: Random): Item[] {
	const shuffled = [...items];
	for (let index = shuffled.length - 1; index > 0; index--) {
		const other = Math.min(index, Math.floor(random() * (index + 1)));
		[shuffled[index], shuffled[other]] = [shuffled[other]!, shuffled[index]!];
	}
	return shuffled;
}
