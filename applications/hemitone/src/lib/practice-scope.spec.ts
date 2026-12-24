import { describe, expect, it } from 'bun:test';
import {
	countOf,
	distanceLabel,
	keyForNote,
	noteForKey,
	octavesLabel,
	shortcutForNote
} from './practice-scope.ts';

describe('octavesLabel', () => {
	it('names one octave, a run and a list', () => {
		expect(octavesLabel([4])).toBe('octave 4');
		expect(octavesLabel([5, 3, 4])).toBe('octaves 3 to 5');
		expect(octavesLabel([2, 4])).toBe('octaves 2, 4');
		expect(octavesLabel([])).toBe('no octave');
	});
});

describe('distanceLabel', () => {
	it('says how far a guess was and which way', () => {
		expect(distanceLabel(4, 7)).toBe('3 semitones higher');
		expect(distanceLabel(4, 3)).toBe('1 semitone lower');
		expect(distanceLabel(11, 9, 'fret')).toBe('2 frets lower');
		expect(distanceLabel(4, 4)).toBe('the same pitch');
	});
});

describe('noteForKey', () => {
	it('answers with letters, and with Shift for sharps', () => {
		expect(noteForKey({ key: 'c', shiftKey: false })).toBe(0);
		expect(noteForKey({ key: 'F', shiftKey: true })).toBe(6);
		expect(noteForKey({ key: 'B', shiftKey: true })).toBe(0);
		expect(noteForKey({ key: 'h', shiftKey: false })).toBeNull();
	});

	it('gives back every note from the key shown for it', () => {
		for (let note = 0; note < 12; note++) {
			const label = keyForNote(note);
			const shiftKey = label.startsWith('⇧');
			expect(noteForKey({ key: label.replace('⇧', ''), shiftKey })).toBe(note);
		}
		expect([0, 1].map(shortcutForNote)).toEqual(['C', 'Shift+C']);
	});
});

it('counts in words', () => {
	expect([countOf(1, 'note'), countOf(3, 'note')]).toEqual(['1 note', '3 notes']);
});
