import { describe, expect, it } from 'bun:test';
import {
	FLAT_KEYS,
	KEY_CARDS,
	SHARP_KEYS,
	majorScale,
	signatureClue,
	signatureLabel
} from './key-signatures.ts';
import { FLAT_NAMES, SHARP_NAMES } from './music.ts';

const card = (id: string) => KEY_CARDS.find((entry) => entry.id === id)!;

describe('key cards', () => {
	it('has fifteen keys, sharps up to seven and flats up to seven', () => {
		expect(SHARP_KEYS.map((entry) => entry.id)).toEqual(['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#']);
		expect(FLAT_KEYS.map((entry) => entry.id)).toEqual(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb']);
	});

	it('starts each scale on the note that names the key', () => {
		for (const entry of KEY_CARDS) {
			const pitchClass = entry.tonic % 12;
			const names: string[] = [SHARP_NAMES[pitchClass]!, FLAT_NAMES[pitchClass]!];
			if (pitchClass === 11) names.push('C♭');
			expect(names).toContain(entry.name);
			expect(majorScale(entry)).toHaveLength(8);
		}
	});
});

describe('clues', () => {
	it('gives the shortcut for reading each kind of signature', () => {
		expect(signatureClue(card('A'))).toBe(
			'The last sharp is G♯. The key is one semitone above it.'
		);
		expect(signatureClue(card('Eb'))).toBe('The second-to-last flat names the key: E♭.');
		expect(signatureClue(card('Cb'))).toBe('The second-to-last flat names the key: C♭.');
		expect(signatureClue(card('F'))).toBe('One flat is always F.');
		expect(signatureClue(card('C'))).toBe('No sharps or flats is always C.');
	});

	it('counts accidentals in words', () => {
		expect(['C', 'G', 'Ab'].map((id) => signatureLabel(card(id)))).toEqual([
			'no sharps or flats',
			'1 sharp',
			'4 flats'
		]);
	});
});
