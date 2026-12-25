/** The fifteen major key signatures, and the shortcut for reading each one. */

export type KeySignatureCard = {
	readonly id: string;
	/** The key's name, e.g. "B♭". */
	readonly name: string;
	/** Sharps when positive, flats when negative. */
	readonly count: number;
	/** The key note as a MIDI number, placed so its scale stays near middle C. */
	readonly tonic: number;
};

const NAMES: readonly (readonly [string, number])[] = [
	['C', 0],
	['G', 1],
	['D', 2],
	['A', 3],
	['E', 4],
	['B', 5],
	['F♯', 6],
	['C♯', 7],
	['F', -1],
	['B♭', -2],
	['E♭', -3],
	['A♭', -4],
	['D♭', -5],
	['G♭', -6],
	['C♭', -7]
];

/** Each sharp is a fifth up, so the key note is seven semitones along the circle per sharp. */
export const KEY_CARDS: readonly KeySignatureCard[] = NAMES.map(([name, count]) => {
	const pitchClass = (((count * 7) % 12) + 12) % 12;
	return {
		id: name.replace('♯', '#').replace('♭', 'b'),
		name,
		count,
		tonic: pitchClass > 7 ? 48 + pitchClass : 60 + pitchClass
	};
});

/** Around the circle of fifths from seven flats to seven sharps, so C is in the middle. */
export const KEYS_BY_FIFTHS = KEY_CARDS.toSorted((one, other) => one.count - other.count);

const SHARP_ORDER = ['F♯', 'C♯', 'G♯', 'D♯', 'A♯', 'E♯', 'B♯'];
const FLAT_ORDER = ['B♭', 'E♭', 'A♭', 'D♭', 'G♭', 'C♭', 'F♭'];

/** "3 sharps", "1 flat", "no sharps or flats". */
export function signatureLabel({ count }: KeySignatureCard): string {
	if (count === 0) return 'no sharps or flats';
	const size = Math.abs(count);
	return `${size} ${count > 0 ? 'sharp' : 'flat'}${size === 1 ? '' : 's'}`;
}

/** The rule that finds this key without counting. */
export function signatureClue({ count }: KeySignatureCard): string {
	if (count === 0) return 'C is the only major key with an empty signature.';
	if (count === -1) return 'One flat is always F.';
	return count > 0
		? `The last sharp is ${SHARP_ORDER[count - 1]}. The key is one semitone above it.`
		: `The second-to-last flat names the key: ${FLAT_ORDER[-count - 2]}.`;
}

/** One octave of the major scale, up from the key note. */
export function majorScale({ tonic }: KeySignatureCard): number[] {
	return [0, 2, 4, 5, 7, 9, 11, 12].map((interval) => tonic + interval);
}
