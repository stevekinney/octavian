/** Where key signatures and notes sit on a five-line staff, for the clefs Hemitone drills. */

export type StaffClef = 'treble' | 'bass' | 'alto' | 'tenor';

export const STAFF_CLEFS: readonly { value: StaffClef; label: string }[] = [
	{ value: 'treble', label: 'Treble' },
	{ value: 'bass', label: 'Bass' },
	{ value: 'alto', label: 'Alto' },
	{ value: 'tenor', label: 'Tenor' }
];

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
/** Letter and octave of the top line, as a count of letter names above C0. */
const TOP_LINE: Record<StaffClef, number> = {
	treble: 5 * 7 + 3, // F5
	bass: 3 * 7 + 5, // A3
	alto: 4 * 7 + 4, // G4
	tenor: 4 * 7 + 2 // E4
};

/**
 * Steps down from the top line, in order. Every clef keeps the treble pattern moved to its own
 * lines, except tenor sharps, which are engraved in a rising pattern so none leaves the staff.
 */
const TREBLE_SHARPS = [0, 3, -1, 2, 5, 1, 4];
const TREBLE_FLATS = [4, 1, 5, 2, 6, 3, 7];
const SHARPS: Record<StaffClef, readonly number[]> = {
	treble: TREBLE_SHARPS,
	bass: TREBLE_SHARPS.map((step) => step + 2),
	alto: TREBLE_SHARPS.map((step) => step + 1),
	tenor: [6, 2, 5, 1, 4, 0, 3]
};
const FLATS: Record<StaffClef, readonly number[]> = {
	treble: TREBLE_FLATS,
	bass: TREBLE_FLATS.map((step) => step + 2),
	alto: TREBLE_FLATS.map((step) => step + 1),
	tenor: TREBLE_FLATS.map((step) => step - 1)
};

/** Steps below the top line for each accidental. Positive counts are sharps, negative flats. */
export function signatureSteps(clef: StaffClef, count: number): readonly number[] {
	return (count >= 0 ? SHARPS : FLATS)[clef].slice(0, Math.abs(count));
}

/** Steps below the top line for a letter, placed inside the staff. */
export function letterStep(clef: StaffClef, letter: string): number {
	return (((TOP_LINE[clef] - LETTERS.indexOf(letter)) % 7) + 7) % 7;
}

/** The letter drawn at a number of steps below the top line. */
export function letterAt(clef: StaffClef, step: number): string {
	return LETTERS[(((TOP_LINE[clef] - step) % 7) + 7) % 7]!;
}

/** Sharps (positive) or flats (negative) in each major signature that practice notates. */
const MAJOR_SIGNATURES = {
	C: 0,
	G: 1,
	D: 2,
	A: 3,
	E: 4,
	B: 5,
	'F#': 6,
	'C#': 7,
	F: -1,
	Bb: -2,
	Eb: -3,
	Ab: -4,
	Db: -5,
	Gb: -6,
	Cb: -7
} as const;

export type MajorSignature = keyof typeof MAJOR_SIGNATURES;

/** The major signature with this many sharps (positive) or flats (negative), seven at most. */
export function majorSignature(count: number): MajorSignature {
	const signatures = Object.keys(MAJOR_SIGNATURES) as MajorSignature[];
	return signatures.find((signature) => MAJOR_SIGNATURES[signature] === count)!;
}

const SHARP_LETTERS = 'FCGDAEB';

export type Accidental = 'sharp' | 'flat' | 'natural';

export type StaffNote = {
	/** Sharps in the key signature when positive, flats when negative. */
	signature: number;
	/** Steps below the top line. Below 0 or above 8 is off the staff. */
	step: number;
	/** The sign the note needs beside it, given what the key signature already says. */
	accidental: Accidental | null;
	/** Steps of the ledger lines that carry the note to the staff. */
	ledgers: number[];
};

/** Place a note key such as `c#/4` on a staff under a major key signature. */
export function staffNote(clef: StaffClef, signature: MajorSignature, noteKey: string): StaffNote {
	const match = /^([a-g])(#|b)?\/(-?\d+)$/.exec(noteKey);
	if (!match) throw new TypeError(`Not a note key: ${noteKey}`);
	const [, lowercase, sign, octave] = match;
	const letter = lowercase!.toUpperCase();
	const step = TOP_LINE[clef] - (Number(octave) * 7 + LETTERS.indexOf(letter));

	const count = MAJOR_SIGNATURES[signature];
	const order = SHARP_LETTERS.indexOf(letter);
	const inKey = count > 0 && order < count ? '#' : count < 0 && 6 - order < -count ? 'b' : '';
	const written = sign ?? '';
	const accidental =
		written === inKey ? null : written === '#' ? 'sharp' : written === 'b' ? 'flat' : 'natural';

	const ledgers: number[] = [];
	for (let line = -2; line >= step; line -= 2) ledgers.push(line);
	for (let line = 10; line <= step; line += 2) ledgers.push(line);

	return { signature: count, step, accidental, ledgers };
}
