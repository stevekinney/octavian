import { describe, expect, it } from 'bun:test';
import {
	answerLabel,
	chordColumns,
	chordFullName,
	chordKind,
	chordMidi,
	chordOptions,
	chordSummary,
	chordSymbol,
	compareChords,
	savedChordName,
	soundsTheSame,
	type ChordSettings
} from './chord-comparison.ts';
import { CHORD_CATALOG, makeFixedQuestion } from './chord-training.ts';

const settings: ChordSettings = {
	mode: 'fixed',
	roots: [0],
	keyId: 'Eb',
	octaves: [4],
	inversion: 0,
	sevenths: false,
	types: ['basic'],
	qualities: ['major', 'minor', 'diminished', 'augmented'],
	setLength: 20
};
const chord = (suffix: Parameters<typeof makeFixedQuestion>[1], root = 0) =>
	makeFixedQuestion(root, suffix, 4, 0);

describe('names', () => {
	it('prints symbols with real accidentals and says them in words', () => {
		expect(chordSymbol(chord('minor', 3))).toBe('E♭m');
		expect(chordFullName(chord('minor'))).toBe('C minor triad');
		expect(chordFullName(makeFixedQuestion(1, 'minorSeventh', 4, 1))).toBe(
			'C♯ minor seventh, first inversion'
		);
		expect(chordKind('power')).toBe('Power chord');
	});

	it('names what was saved', () => {
		expect(savedChordName('halfDiminishedSeventh')).toBe('Half diminished seventh');
		expect(savedChordName('10:major')).toBe('B♭');
	});
});

describe('chordOptions', () => {
	it('offers only the selected roots, with one answer per chord across registers', () => {
		const selected = { ...settings, roots: [0, 7], octaves: [3, 5] };
		const lower = chordOptions(selected, null, 3);
		const higher = chordOptions(selected, null, 5);
		expect(lower.map((option) => option.answer)).toEqual([
			'0:major',
			'0:minor',
			'0:diminished',
			'0:augmented',
			'7:major',
			'7:minor',
			'7:diminished',
			'7:augmented'
		]);
		expect(higher.map((option) => option.answer)).toEqual(lower.map((option) => option.answer));
		expect(higher.map(chordMidi)).toEqual(
			lower.map((option) => chordMidi(option).map((note) => note + 24))
		);
		expect(lower.map((option) => answerLabel(option, lower))).toEqual([
			'C',
			'Cm',
			'Cdim',
			'Caug',
			'G',
			'Gm',
			'Gdim',
			'Gaug'
		]);
		expect(chordSummary(selected, lower, false)).toBe('Roots C and G, octaves 3, 5, 8 triads');
		expect(soundsTheSame(lower[0]!, higher[0]!)).toBe(true);
		expect(soundsTheSame(lower[0]!, lower[4]!)).toBe(false);
	});

	it('requires an octave and, for ordinary fixed questions, a root', () => {
		expect(chordOptions({ ...settings, octaves: [] }, null)).toEqual([]);
		expect(chordOptions({ ...settings, roots: [] }, null)).toEqual([]);
		expect(chordOptions({ ...settings, roots: [], mode: 'diatonic' }, null)).toHaveLength(7);
	});

	it('summarizes one root and one key', () => {
		expect(chordSummary(settings, chordOptions(settings, null), false)).toBe(
			'Root C, octave 4, 4 triads'
		);
		const inKey = { ...settings, mode: 'diatonic' as const };
		const options = chordOptions(inKey, null);
		expect(chordSummary(inKey, options, false)).toBe('Chords in E♭ major, octave 4, 7 triads');
		expect(options.map((option) => answerLabel(option, options))).toEqual([
			'E♭',
			'Fm',
			'Gm',
			'A♭',
			'B♭',
			'Cm',
			'Ddim'
		]);
	});

	it('narrows to saved chords from either mode, and skips unknown ones', () => {
		const options = chordOptions(settings, ['minor', '0:minor', '2:major', 'nonsense', '15:major']);
		expect(options.map((option) => option.answer)).toEqual(['0:minor', '2:major']);
		expect(options.map(chordSymbol)).toEqual(['Cm', 'D']);
		expect(chordOptions({ ...settings, roots: [0, 7] }, ['7:major'], 5).map(chordMidi)).toEqual([
			[79, 83, 86]
		]);
	});
});

describe('compareChords', () => {
	it('points at the one note that differs', () => {
		const { columns, sentence } = compareChords(chord('minor'), chord('major'));
		expect(sentence).toBe('Only the third is different, by 1 semitone. Press a note to hear it.');
		expect(
			columns.map((column) => [column.chord?.name, column.guess?.name, column.caption])
		).toEqual([
			['C', 'C', 'root'],
			['E♭', 'E', 'third'],
			['G', 'G', 'fifth']
		]);
	});

	it('says how far off several notes are when they all moved as far', () => {
		expect(compareChords(chord('diminished'), chord('major')).sentence).toStartWith(
			'The third and the fifth are different, each by 1 semitone.'
		);
	});

	it('names what stands in for a note that is not there', () => {
		const { columns, sentence } = compareChords(chord('suspendedFourth'), chord('major'));
		expect(columns.map((column) => column.caption)).toEqual(['root', 'third', 'fourth', 'fifth']);
		expect(sentence).toStartWith('The answer has a fourth where your guess has a third.');
	});

	it('names the notes of one chord', () => {
		expect(
			chordColumns(chord('minor')).map((column) => [column.chord?.name, column.caption])
		).toEqual([
			['C', 'root'],
			['E♭', 'third'],
			['G', 'fifth']
		]);
	});

	it('lines up chords of different sizes by degree', () => {
		const { columns, sentence } = compareChords(chord('dominantSeventh'), chord('major'));
		expect(columns.at(-1)).toMatchObject({ guess: null, caption: 'seventh', differs: true });
		expect(sentence).toStartWith('The answer has 4 notes and your guess has 3.');
	});

	it('counts shared notes when the roots differ', () => {
		expect(compareChords(chord('major'), chord('minor', 9)).sentence).toStartWith(
			'The two chords share 2 notes.'
		);
	});

	it('has a sentence for every pair in the catalog', () => {
		for (const first of CHORD_CATALOG)
			for (const second of CHORD_CATALOG)
				if (!soundsTheSame(chord(first.id), chord(second.id)))
					expect(compareChords(chord(first.id), chord(second.id)).sentence).not.toMatch(
						/undefined|^ | {2}|has \./
					);
	});
});

it('accepts either name of one sound', () => {
	expect(soundsTheSame(chord('augmentedSeventh'), chord('dominantSevenSharpFive'))).toBe(true);
	expect(soundsTheSame(chord('major'), chord('minor'))).toBe(false);
});
