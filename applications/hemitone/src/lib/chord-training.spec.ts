import { describe, expect, it } from 'bun:test';
import {
	CHORD_CATALOG,
	answerIsCorrect,
	chordAt,
	diatonicChords,
	fixedChordOptions,
	makeFixedQuestion,
	supportedInversions,
	evenColumns
} from './chord-training.ts';

describe('chord training catalog', () => {
	it('deduplicates the complete canonical Octavian catalog', () => {
		expect(CHORD_CATALOG.length).toBeGreaterThan(20);
		expect(new Set(CHORD_CATALOG.map((chord) => chord.id)).size).toBe(CHORD_CATALOG.length);
	});

	it('filters fixed questions by broad quality', () => {
		const options = fixedChordOptions(['major', 'minor']);
		expect(options.length).toBeGreaterThan(2);
		expect(options.every((chord) => chord.quality === 'major' || chord.quality === 'minor')).toBe(
			true
		);
	});

	it('creates playable inverted chords and scores the chosen root and suffix', () => {
		const question = makeFixedQuestion(0, 'majorSeventh', 4, 1);
		expect(question.chord.notes).toHaveLength(4);
		expect(question.chord.inversionIndex).toBe(1);
		expect(answerIsCorrect(question, '0:majorSeventh')).toBe(true);
		expect(answerIsCorrect(question, '0:minorSeventh')).toBe(false);
		expect(answerIsCorrect(question, '7:majorSeventh')).toBe(false);
	});

	it('limits inversion choices to the chord cardinality', () => {
		expect(supportedInversions(3)).toHaveLength(3);
		expect(supportedInversions(4)).toHaveLength(4);
	});

	it('generates seven diatonic triads for a major key', () => {
		const chords = diatonicChords('C', 4, false, 0);
		expect(chords).toHaveLength(7);
		expect(new Set(chords.map((chord) => chord.answer)).size).toBe(7);
		expect(chords[0].chord.name.toString()).toBe('C');
		expect(chords[1].chord.quality).toBe('minor');
	});

	it('names chords in a minor key by its signature', () => {
		const roots = (key: string) =>
			diatonicChords(key, 4, false, 0).map(({ chord }) => chord.root.note as string);
		expect(roots('C:aeolian')).toEqual(['C', 'D', 'Eb', 'F', 'G', 'Ab', 'Bb']);
		expect(roots('Db:aeolian')).toEqual(['C#', 'D#', 'E', 'F#', 'G#', 'A', 'B']);
	});

	it('clamps unsupported inversions to the last chord tone', () => {
		expect(chordAt(0, 'major', 4, 6).inversionIndex).toBe(2);
	});
});

describe('evenColumns', () => {
	it('never leaves one answer alone under a longer row', () => {
		expect([4, 7, 11].map((count) => evenColumns(count, 4))).toEqual([4, 4, 4]);
		expect([5, 9].map((count) => evenColumns(count, 4))).toEqual([3, 3]);
		for (let count = 3; count <= 40; count++)
			for (const most of [4, 6]) {
				const columns = evenColumns(count, most);
				if (columns > 2) expect(count % columns).not.toBe(1);
			}
	});
});
