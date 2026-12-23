import { describe, expect, it } from 'bun:test';
import { STAFF_CLEFS, letterAt, letterStep, signatureSteps, staffNote } from './staff.ts';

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

describe('staffNote', () => {
	it('places a note by its letter and octave', () => {
		expect(staffNote('treble', 'C', 'f/5').step).toBe(0);
		expect(staffNote('treble', 'C', 'e/4').step).toBe(8);
		expect(staffNote('bass', 'C', 'a/3').step).toBe(0);
		expect(staffNote('bass', 'C', 'g/2').step).toBe(8);
	});

	it('adds a ledger line for each line between the note and the staff', () => {
		expect(staffNote('treble', 'C', 'd/4').ledgers).toEqual([]);
		expect(staffNote('treble', 'C', 'c/4').ledgers).toEqual([10]);
		expect(staffNote('treble', 'C', 'e/2').ledgers).toEqual([10, 12, 14, 16, 18, 20, 22]);
		expect(staffNote('treble', 'C', 'c/6').ledgers).toEqual([-2, -4]);
	});

	it('writes only the accidentals the key signature does not already say', () => {
		expect(staffNote('treble', 'C', 'c#/5').accidental).toBe('sharp');
		expect(staffNote('treble', 'C', 'b/4').accidental).toBeNull();
		expect(staffNote('treble', 'D', 'c#/5').accidental).toBeNull();
		expect(staffNote('treble', 'D', 'c/5').accidental).toBe('natural');
		expect(staffNote('treble', 'F', 'bb/4').accidental).toBeNull();
		expect(staffNote('treble', 'F', 'b/4').accidental).toBe('natural');
		expect(staffNote('treble', 'F#', 'e#/5').accidental).toBeNull();
		expect(staffNote('bass', 'Db', 'gb/2').accidental).toBeNull();
		expect(staffNote('bass', 'Db', 'f/2').accidental).toBeNull();
	});

	it('refuses anything that is not a note key', () => {
		expect(() => staffNote('treble', 'C', '')).toThrow(TypeError);
	});
});
