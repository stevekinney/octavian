import { describe, expect, it } from 'bun:test';
import { STAFF_CLEFS, letterAt, letterStep, signatureSteps } from './staff.ts';

describe('signatureSteps', () => {
	for (const { value: clef } of STAFF_CLEFS) {
		it(`puts sharps and flats on the right letters in ${clef} clef`, () => {
			const letters = (count: number) =>
				signatureSteps(clef, count)
					.map((step) => letterAt(clef, step))
					.join('');
			expect(letters(7)).toBe('FCGDAEB');
			expect(letters(-7)).toBe('BEADGCF');
		});

		it(`keeps every accidental within a space of the staff in ${clef} clef`, () => {
			for (const step of [...signatureSteps(clef, 7), ...signatureSteps(clef, -7)]) {
				expect(step).toBeGreaterThanOrEqual(-1);
				expect(step).toBeLessThanOrEqual(9);
			}
		});
	}

	it('draws nothing for C major', () => {
		expect(signatureSteps('treble', 0)).toEqual([]);
	});
});

describe('letterStep', () => {
	it('is the inverse of letterAt', () => {
		for (const { value: clef } of STAFF_CLEFS)
			for (const letter of 'ABCDEFG') expect(letterAt(clef, letterStep(clef, letter))).toBe(letter);
	});
});
