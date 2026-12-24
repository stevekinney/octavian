import { describe, expect, it } from 'bun:test';
import {
	KEYS_BY_FIFTHS,
	KEY_CARDS,
	majorScale,
	signatureClue,
	signatureLabel
} from './key-signatures.ts';
import { FLAT_NAMES, SHARP_NAMES } from './music.ts';

const card = (id: string) => KEY_CARDS.find((entry) => entry.id === id)!;

describe('key cards', () => {
	it('has fifteen keys, sharps up to seven and flats up to seven', () => {
		expect(KEYS_BY_FIFTHS.map((entry) => entry.id).join(' ')).toBe(
			'Cb Gb Db Ab Eb Bb F C G D A E B F# C#'
		);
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
		expect(signatureClue(card('C'))).toBe('C is the only major key with an empty signature.');
	});

	it('counts accidentals in words', () => {
		expect(['C', 'G', 'Ab'].map((id) => signatureLabel(card(id)))).toEqual([
			'no sharps or flats',
			'1 sharp',
			'4 flats'
		]);
	});
});
