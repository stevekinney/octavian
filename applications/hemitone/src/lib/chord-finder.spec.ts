import { describe, expect, it } from 'bun:test';
import { identifyGuitarChords } from 'octavian';
import {
	DEFAULT_FILTERS,
	addBarre,
	belongsTo,
	changeFret,
	describeShape,
	filterLabels,
	filterSummary,
	firstVisibleFret,
	otherNames,
	readChordName
} from './chord-finder.ts';
import { findVoicings } from './chord-voicings.ts';

const STANDARD = [40, 45, 50, 55, 59, 64];
const barre = { finger: 1, fret: 3, fromString: 0, toString: 5 };

describe('readChordName', () => {
	it.each([
		['C', 'C'],
		[' f♯m7 ', 'F#m7'],
		['B♭/F', 'Bb/F'],
		['Cmin7', 'Cm7'],
		['C-7', 'Cm7'],
		['CM7', 'Cmaj7'],
		['Cmaj', 'C'],
		['CMaj7', 'Cmaj7'],
		['F-7/C', 'Fm7/C']
	])('reads %p as %p', (text, name) => {
		expect(readChordName(text)?.name).toBe(name);
	});

	it('refuses text that names no chord', () => {
		expect(readChordName('')).toBeNull();
		expect(readChordName('Hello')).toBeNull();
	});
});

describe('names', () => {
	it('leaves out names that need double accidentals', () => {
		expect(otherNames(identifyGuitarChords([null, 0, 2, 0, 1, 0]), 'A')).toEqual(['C6/A']);
		expect(otherNames(identifyGuitarChords([null, 3, 2, 0, 1, 0]), 'C')).toEqual([]);
	});

	it('knows whether the neck still shows the chord', () => {
		const { chord } = readChordName('Dm7')!;
		expect(belongsTo([50, 57, 60, 65], chord)).toBe(true);
		expect(belongsTo([48, 52, 55], chord)).toBe(false);
	});

	it('names each filter by its value', () => {
		const chord = readChordName('Eb')!.chord;
		expect(filterLabels(DEFAULT_FILTERS, chord)).toEqual({
			bass: 'Any bass note',
			frets: 'Frets 0 to 22',
			span: 'Span of 3',
			fingers: '4 fingers',
			shape: 'Any shape',
			tones: 'All chord tones'
		});
		expect(
			filterLabels(
				{ ...DEFAULT_FILTERS, bassPitchClass: 10, allowBarres: false, allowMuted: false },
				chord
			)
		).toMatchObject({ bass: 'B♭ in the bass', shape: 'No barres or muted strings' });
	});

	it('sums up only the filters that were changed', () => {
		const chord = readChordName('C')!.chord;
		expect(filterSummary(DEFAULT_FILTERS, chord)).toBe('');
		expect(
			filterSummary(
				{ ...DEFAULT_FILTERS, bassPitchClass: 4, maxFretSpan: 4, allowBarres: false },
				chord
			)
		).toBe('E in the bass, span of 4, no barres');
	});
});

describe('shapes', () => {
	it('starts at the nut unless the shape is past it', () => {
		expect(firstVisibleFret([null, 3, 2, 0, 1, 0], 5)).toBe(1);
		expect(firstVisibleFret([8, 10, 10, 9, 8, 8], 5)).toBe(8);
		expect(firstVisibleFret([null, null, 0, 0, 0, 0], 5)).toBe(1);
	});

	it('describes every string, low to high', () => {
		expect(describeShape([null, 3, 0], [40, 45, 50])).toBe('E 2 muted, A 2 fret 3, D 3 open');
	});

	it('lays a barre under strings already stopped higher', () => {
		const shape = addBarre({ frets: [null, 5, 5, 4, 0, null], fingers: [], barres: [] }, barre);
		expect(shape.frets).toEqual([3, 5, 5, 4, 3, 3]);
		expect(changeFret(shape, 2, 6).barres).toEqual([barre]);
		expect(changeFret(shape, 2, 1).barres).toEqual([]);
		expect(changeFret(shape, 0, null).barres).toEqual([]);
	});
});

describe('search order', () => {
	it('starts with complete shapes that have the root in the bass', () => {
		const shapes = findVoicings({ ...DEFAULT_FILTERS, maxFret: 5, chord: 'C', tuning: STANDARD });
		const all = [...shapes];
		expect(all[0]?.frets).toEqual([null, 3, 2, 0, 1, 0]);
		const firstGap = all.findIndex(({ frets }) => frets.join().includes('3,,'));
		const firstInversion = all.findIndex(({ bass }) => !bass.startsWith('C'));
		expect(firstGap).toBeGreaterThan(0);
		expect(firstInversion).toBeGreaterThan(firstGap);
		expect(all.slice(firstInversion).every(({ bass }) => !bass.startsWith('C'))).toBe(true);
	});
});
