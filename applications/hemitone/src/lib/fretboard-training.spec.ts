import { describe, expect, it } from 'bun:test';
import {
	DEFAULT_FRETBOARD_SETTINGS as settings,
	allOrSome,
	exerciseFrom,
	fretboardSummary,
	guessedPosition,
	neckOctaves,
	positionsInRange,
	withNeck
} from './fretboard-training.ts';

const question = (stringIndex: number, fret: number) => ({
	position: { stringIndex, fret, midi: settings.tuning[stringIndex]! + fret },
	settings
});

describe('exercises', () => {
	it('reads the exercise from the address and falls back to naming', () => {
		const at = (search: string) => exerciseFrom(new URL(`http://localhost/fretboard${search}`));
		expect([at(''), at('?exercise=find'), at('?exercise=read'), at('?exercise=x')]).toEqual([
			'name',
			'find',
			'read',
			'name'
		]);
	});
});

describe('positionsInRange', () => {
	it('finds every E flat in the first twelve frets', () => {
		expect(positionsInRange(settings, [3]).map((spot) => [spot.stringIndex, spot.fret])).toEqual([
			[0, 11],
			[1, 6],
			[2, 1],
			[3, 8],
			[4, 4],
			[5, 11]
		]);
	});

	it('honors strings and a broken set of octaves', () => {
		const narrow = { ...settings, strings: [0, 5], octaves: [2, 5] };
		const octaves = new Set(positionsInRange(narrow).map((spot) => Math.floor(spot.midi / 12) - 1));
		expect([...octaves]).toEqual([2, 5]);
		expect(positionsInRange({ ...settings, strings: [] })).toEqual([]);
	});
});

describe('guessedPosition', () => {
	it('puts the guess on the same string, as near as it can be', () => {
		expect(guessedPosition(question(4, 11), 8)).toEqual({ stringIndex: 4, fret: 9, midi: 68 });
	});

	it('goes an octave the other way at either end of the neck', () => {
		expect(guessedPosition(question(0, 0), 3).fret).toBe(11);
		expect(guessedPosition(question(0, 22), 4).fret).toBe(24 - 12);
	});
});

describe('settings', () => {
	it('summarizes only what narrows the neck', () => {
		expect(fretboardSummary(settings, false)).toBe('Chromatic, frets 0 to 12, all strings');
		expect(
			fretboardSummary(
				{ ...settings, keyId: 'Eb', strings: [0, 1, 2, 3], octaves: [3], frets: [5, 5] },
				false
			)
		).toBe('E♭ major, fret 5, 4 strings, octave 3');
		const all = 'Chromatic, frets 0 to 12, all strings';
		expect(fretboardSummary({ ...settings, tuning: [28, 33, 38, 43] }, false)).toBe(`${all}, Bass`);
		expect(fretboardSummary({ ...settings, tuning: [28, 33] }, false)).toBe(
			`${all}, custom tuning`
		);
	});

	it('keeps choices that still fit a new neck', () => {
		const next = withNeck(
			{ ...settings, fretCount: 24, frets: [3, 24], strings: [0, 5], octaves: [2, 6] },
			{ tuning: [40, 45, 50, 55], fretCount: 21 }
		);
		expect(next).toMatchObject({ frets: [3, 21], strings: [3], octaves: [2] });
		expect(neckOctaves(next)).toEqual([2, 3, 4, 5]);
	});

	it('follows the chosen strings when one is added or removed at the low end', () => {
		const tuning = [40, 45, 50, 55, 59, 64];
		const chosen = { ...settings, tuning, strings: [0, 5] };
		expect(withNeck(chosen, { tuning: [35, ...tuning] }).strings).toEqual([0, 1, 6]);
		expect(withNeck(chosen, { tuning: tuning.slice(1) }).strings).toEqual([4]);
		expect(withNeck(chosen, { tuning: [38, ...tuning.slice(1)] }).strings).toEqual([0, 5]);
	});

	it('goes back to all when a new neck has none of what was chosen', () => {
		const next = withNeck(
			{ ...settings, strings: [0], octaves: [6] },
			{ tuning: [28, 33, 38, 43] }
		);
		expect(next).toMatchObject({ strings: null, octaves: null });
		expect(withNeck({ ...settings, strings: [] }, { tuning: [28, 33] }).strings).toEqual([]);
	});

	it('remembers a full selection as all', () => {
		expect(allOrSome([0, 1], 2)).toBeNull();
		expect(allOrSome([0], 2)).toEqual([0]);
	});
});
