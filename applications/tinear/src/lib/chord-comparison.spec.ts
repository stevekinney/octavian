import { describe, expect, it } from 'bun:test';
import {
	answerLabel,
	chordFullName,
	chordKind,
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
	root: 0,
	keyId: 'Eb',
	octave: 4,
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
		const options = chordOptions(settings, ['minor', '2:major', 'nonsense', '15:major']);
		expect(options.map((option) => option.answer)).toEqual(['minor', '2:major']);
		expect(options.map(chordSymbol)).toEqual(['Cm', 'D']);
	});
});

describe('compareChords', () => {
	it('points at the one note that differs', () => {
		const { columns, sentence } = compareChords(chord('minor'), chord('major'));
		expect(sentence).toBe('Only the third is different. Play the notes one at a time.');
		expect(
			columns.map((column) => [column.chord?.name, column.guess?.name, column.caption])
		).toEqual([
			['C', 'C', 'the root'],
			['E♭', 'E', '1 semitone apart'],
			['G', 'G', 'the fifth']
		]);
	});

	it('lines up chords of different sizes by degree', () => {
		const { columns, sentence } = compareChords(chord('dominantSeventh'), chord('major'));
		expect(columns.at(-1)).toMatchObject({ guess: null, caption: 'the seventh', differs: true });
		expect(sentence).toStartWith('The chord has 4 notes and your guess has 3.');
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
						/undefined|^ /
					);
	});
});

it('accepts either name of one sound', () => {
	expect(soundsTheSame(chord('augmentedSeventh'), chord('dominantSevenSharpFive'))).toBe(true);
	expect(soundsTheSame(chord('major'), chord('minor'))).toBe(false);
});
