import { describe, expect, it } from 'bun:test';
import {
	DEFAULT_EAR_SETTINGS,
	cleanNotes,
	drawNote,
	earSummary,
	isEarSettings,
	mixedUpNotes,
	stepsBetween,
	type EarAnswer
} from './ear-training.ts';
import { randomFrom } from './learning/drills/index.ts';

const answer = (pc: number, guess: number): EarAnswer => ({
	question: { pc, octave: 4 },
	answer: guess,
	correct: pc === guess
});

describe('settings', () => {
	it('accepts the defaults and rejects values the page cannot show', () => {
		expect(isEarSettings(DEFAULT_EAR_SETTINGS)).toBe(true);
		for (const broken of [
			{ keyId: 'H' },
			{ notes: [12] },
			{ octaves: [1] },
			{ setLength: 7 },
			{ notes: 'all' }
		])
			expect(isEarSettings({ ...DEFAULT_EAR_SETTINGS, ...broken })).toBe(false);
	});

	it('summarizes in one line', () => {
		expect(earSummary(DEFAULT_EAR_SETTINGS, false)).toBe('Chromatic, octave 4, 12 notes');
		expect(earSummary({ ...DEFAULT_EAR_SETTINGS, keyId: 'Eb:dorian', notes: [3] }, false)).toBe(
			'E♭ dorian, octave 4, 1 note'
		);
		expect(earSummary({ ...DEFAULT_EAR_SETTINGS, notes: [4, 7] }, true)).toBe(
			'Notes you mixed up, octave 4, 2 notes'
		);
	});
});

describe('drawNote', () => {
	it('stays inside the settings', () => {
		const random = randomFrom('inside');
		for (let draw = 0; draw < 50; draw++) {
			const pitch = drawNote({ notes: [2, 9], octaves: [3, 5] }, random)!;
			expect([2, 9]).toContain(pitch.pc);
			expect([3, 5]).toContain(pitch.octave);
		}
	});

	it('has nothing to ask without notes or octaves', () => {
		expect(drawNote({ notes: [], octaves: [4] }, () => 0)).toBeNull();
		expect(drawNote({ notes: [0], octaves: [] }, () => 0)).toBeNull();
	});
});

describe('after a set', () => {
	const answers = [answer(4, 7), answer(4, 4), answer(9, 9), answer(0, 0)];
	it('separates notes that were always right from ones that were mixed up', () => {
		expect(cleanNotes(answers)).toEqual([0, 9]);
		expect(mixedUpNotes(answers)).toEqual([4, 7]);
	});
});

it('walks from a guess to the note, up or down', () => {
	expect(stepsBetween(7, 4)).toEqual([7, 6, 5, 4]);
	expect(stepsBetween(2, 4)).toEqual([2, 3, 4]);
});
