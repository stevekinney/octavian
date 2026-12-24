import { describe, expect, it } from 'bun:test';
import {
	TUNINGS,
	allPositions,
	eligiblePositions,
	notationKey,
	pickPosition,
	tuningClef,
	tuningName,
	tuningSpelling,
	usualTuning,
	withLowerString
} from './fretboard.ts';
import { KEYS, keyById, scalePitchClassSet } from './music.ts';
import { staffNote } from './staff.ts';

describe('fretboard model', () => {
	it('contains the expected low-to-high tuning presets', () => {
		expect(TUNINGS).toEqual([
			{ id: 'standard', label: 'Standard', notes: [40, 45, 50, 55, 59, 64] },
			{ id: 'halfStepDown', label: 'Half Step Down', notes: [39, 44, 49, 54, 58, 63] },
			{ id: 'wholeStepDown', label: 'Whole Step Down', notes: [38, 43, 48, 53, 57, 62] },
			{ id: 'dropD', label: 'Drop D', notes: [38, 45, 50, 55, 59, 64] },
			{ id: 'dropC', label: 'Drop C', notes: [36, 43, 50, 55, 59, 64] },
			{ id: 'openD', label: 'Open D', notes: [38, 45, 50, 54, 57, 62] },
			{ id: 'openE', label: 'Open E', notes: [40, 47, 52, 56, 59, 64] },
			{ id: 'DADGAD', label: 'DADGAD', notes: [38, 45, 50, 55, 57, 62] },
			{ id: 'openG', label: 'Open G', notes: [38, 43, 50, 55, 59, 62] },
			{ id: 'bass', label: 'Bass', notes: [28, 33, 38, 43] }
		]);
	});

	it('builds open strings and fretted MIDI notes', () => {
		const positions = allPositions(TUNINGS[0].notes, 21);
		expect(positions).toHaveLength(6 * 22);
		expect(positions[0]).toEqual({ stringIndex: 0, fret: 0, midi: 40 });
		expect(positions.at(-1)).toEqual({ stringIndex: 5, fret: 21, midi: 85 });
	});

	it('filters eligible notes by pitch class across octaves', () => {
		const positions = eligiblePositions([40, 45], 24, [4]).filter(
			({ stringIndex }) => stringIndex === 0
		);
		expect(positions.map(({ fret }) => fret)).toEqual([0, 12, 24]);
	});

	it('filters eligible positions by octave, string, and fret scope', () => {
		const positions = eligiblePositions([40, 45], 24, [4], {
			octaveLo: 2,
			octaveHi: 3,
			stringIndices: [0],
			fretLo: 1,
			fretHi: 20
		});
		expect(positions).toEqual([{ stringIndex: 0, fret: 12, midi: 52 }]);
	});

	it('applies each scope bound inclusively and returns no matches when scopes do not overlap', () => {
		expect(
			eligiblePositions([40], 24, [4], { octaveLo: 3, octaveHi: 3 }).map(({ fret }) => fret)
		).toEqual([12]);
		expect(
			eligiblePositions([40], 24, [4], { fretLo: 12, fretHi: 12 }).map(({ fret }) => fret)
		).toEqual([12]);
		expect(
			eligiblePositions([40, 45], 24, [4], { stringIndices: [1], fretLo: 0, fretHi: 0 })
		).toEqual([]);
		expect(eligiblePositions([40], 24, [4], { octaveLo: 5 })).toEqual([]);
	});

	it('filters by multiple selected strings, including nonadjacent strings', () => {
		const positions = eligiblePositions([40, 45, 50, 55], 21, [2, 4], {
			stringIndices: [0, 2],
			fretLo: 0,
			fretHi: 0
		});
		expect(positions).toEqual([
			{ stringIndex: 0, fret: 0, midi: 40 },
			{ stringIndex: 2, fret: 0, midi: 50 }
		]);
	});

	it('returns no matches for an explicitly empty string scope', () => {
		expect(eligiblePositions([40, 45], 24, [4], { stringIndices: [] })).toEqual([]);
	});

	it('picks uniformly by the injected draw and permits repeats', () => {
		const positions = allPositions([40], 21).slice(0, 3);
		const first = pickPosition(positions, () => 0);
		const repeated = pickPosition(positions, () => 0);
		expect(first).toBe(repeated);
		expect(pickPosition(positions, () => 0.999)?.fret).toBe(2);
		expect(pickPosition([], () => 0)).toBeNull();
	});

	it('names a tuning by its preset, then by what it was saved as', () => {
		const saved = [{ name: 'Porch', notes: [36, 45, 50] }];
		expect(tuningName([28, 33, 38, 43])).toBe('Bass');
		expect(tuningName([36, 45, 50], saved)).toBe('Porch');
		expect(tuningName([36, 45, 51], saved)).toBe('Custom');
	});

	it('spells a half step down with flats and other altered strings with sharps', () => {
		expect(tuningSpelling([39, 44, 49, 54, 58, 63])).toBe('flat');
		expect(tuningSpelling([37, 45, 50, 55, 59, 64])).toBe('sharp');
	});

	it('knows the usual tuning for four to eight strings', () => {
		expect([2, 3, 4, 5, 6, 7, 8, 9].map((count) => usualTuning(count)?.length)).toEqual([
			undefined,
			undefined,
			4,
			5,
			6,
			7,
			8,
			undefined
		]);
		expect(withLowerString([28, 33, 38, 43])).toEqual([...usualTuning(5)!]);
		expect(withLowerString([23, 28])).toEqual([21, 23, 28]);
	});

	it('writes basses in bass clef', () => {
		expect(
			TUNINGS.filter((preset) => tuningClef(preset.notes) === 'bass').map(({ id }) => id)
		).toEqual(['bass']);
	});

	it('spells notation with key-aware accidentals and correct octaves', () => {
		const written = (midi: number, id: string) => notationKey(midi, keyById(id).spelling);
		expect(written(61, 'C')).toBe('c#/4');
		expect(written(61, 'Db')).toBe('db/4');
		expect(written(65, 'B')).toBe('f/4');
		expect(written(60, 'Db')).toBe('c/4');
		expect(written(64, 'chromatic')).toBe('e/4');
		expect(written(65, 'F#')).toBe('e#/4');
		expect(written(59, 'Ab:aeolian')).toBe('cb/4');
	});

	it('needs no accidental beside a note that is in the key', () => {
		for (const key of KEYS.filter(({ tonicPc }) => tonicPc !== null))
			for (const pc of scalePitchClassSet(key)) {
				const note = staffNote('treble', key.signature, notationKey(60 + pc, key.spelling));
				expect([key.id, pc, note.accidental]).toEqual([key.id, pc, null]);
			}
	});
});
