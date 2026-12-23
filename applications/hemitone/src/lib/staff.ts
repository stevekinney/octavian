/** Where a key signature and its key note sit on a five-line staff, for the clefs Hemitone drills. */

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
