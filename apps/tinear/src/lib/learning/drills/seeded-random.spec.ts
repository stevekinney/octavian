import { describe, expect, it } from 'bun:test';
import { pickOne, randomFrom, shuffle } from './seeded-random.ts';

describe('randomFrom', () => {
	it('repeats the same numbers for the same seed', () => {
		const draw = (seed: string) => {
			const random = randomFrom(seed);
			return [random(), random(), random()];
		};
		expect(draw('tin')).toEqual(draw('tin'));
		expect(draw('tin')).not.toEqual(draw('ear'));
	});

	it('uses Math.random without a seed', () => {
		expect(randomFrom(null)).toBe(Math.random);
	});
});

describe('pickOne', () => {
	it('covers the whole list and nothing past it', () => {
		expect(pickOne(['a', 'b', 'c'], () => 0)).toBe('a');
		expect(pickOne(['a', 'b', 'c'], () => 0.999)).toBe('c');
		expect(pickOne(['a', 'b', 'c'], () => 1)).toBe('c');
	});

	it('returns null from an empty list', () => {
		expect(pickOne([], () => 0)).toBeNull();
	});
});

describe('shuffle', () => {
	it('keeps every item and leaves the original alone', () => {
		const original = [1, 2, 3, 4, 5];
		const shuffled = shuffle(original, randomFrom('deck'));
		expect(original).toEqual([1, 2, 3, 4, 5]);
		expect(shuffled.toSorted()).toEqual(original);
		expect(shuffled).not.toEqual(original);
	});
});
