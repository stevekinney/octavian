import { midiLabel, normalizePitchClass, type Spelling } from './music.ts';

export type FretCount = 21 | 22 | 24;

export type FretPosition = {
	readonly stringIndex: number;
	readonly fret: number;
	readonly midi: number;
};

export type PositionScope = {
	readonly octaveLo?: number;
	readonly octaveHi?: number;
	readonly stringIndices?: readonly number[];
	readonly fretLo?: number;
	readonly fretHi?: number;
};

export type TuningPreset = {
	readonly id: string;
	readonly label: string;
	readonly notes: readonly number[];
};

export const TUNINGS: readonly TuningPreset[] = [
	{ id: 'standard', label: 'Standard', notes: [40, 45, 50, 55, 59, 64] },
	{ id: 'halfStepDown', label: 'Half Step Down', notes: [39, 44, 49, 54, 58, 63] },
	{ id: 'wholeStepDown', label: 'Whole Step Down', notes: [38, 43, 48, 53, 57, 62] },
	{ id: 'dropD', label: 'Drop D', notes: [38, 45, 50, 55, 59, 64] },
	{ id: 'dropC', label: 'Drop C', notes: [36, 43, 50, 55, 59, 64] },
	{ id: 'openD', label: 'Open D', notes: [38, 45, 50, 54, 57, 62] },
	{ id: 'openE', label: 'Open E', notes: [40, 47, 52, 56, 59, 64] },
	{ id: 'DADGAD', label: 'DADGAD', notes: [38, 45, 50, 55, 57, 62] },
	{ id: 'openG', label: 'Open G', notes: [38, 43, 50, 55, 59, 62] },
	{ id: 'bass', label: 'Bass', notes: [28, 33, 38, 43] }
] as const;

export const STANDARD_TUNING: readonly number[] = TUNINGS[0]!.notes;
export const FEWEST_STRINGS = 2;
export const MOST_STRINGS = 8;
/** How far a string can be tuned, from A0 to E5. */
export const LOWEST_OPEN_STRING = 21;
export const HIGHEST_OPEN_STRING = 76;

export function sameTuning(first: readonly number[], second: readonly number[]): boolean {
	return first.length === second.length && first.every((midi, index) => midi === second[index]);
}

/** The preset's label, the name it was saved under, or "Custom". */
export function tuningName(
	tuning: readonly number[],
	saved: readonly { readonly name: string; readonly notes: readonly number[] }[] = []
): string {
	return (
		TUNINGS.find((preset) => sameTuning(preset.notes, tuning))?.label ??
		saved.find((entry) => sameTuning(entry.notes, tuning))?.name ??
		'Custom'
	);
}

/** Tunings a half step down read E♭ and B♭, not D♯ and A♯. */
export function tuningSpelling(tuning: readonly number[]): 'flat' | 'sharp' {
	return tuning.some((midi) => midi % 12 === 3 || midi % 12 === 10) ? 'flat' : 'sharp';
}

/** What an instrument with this many strings is usually tuned to, when there is a usual one. */
export function usualTuning(strings: number): readonly number[] | null {
	const bass = [28, 33, 38, 43];
	const usual: Record<number, readonly number[]> = {
		4: bass,
		5: [23, ...bass],
		6: STANDARD_TUNING,
		7: [35, ...STANDARD_TUNING],
		8: [30, 35, ...STANDARD_TUNING]
	};
	return usual[strings] ?? null;
}

/** One more string, a fourth below the lowest. */
export function withLowerString(tuning: readonly number[]): readonly number[] {
	return [Math.max(LOWEST_OPEN_STRING, tuning[0]! - 5), ...tuning];
}

/** Basses are read in bass clef, and everything higher in treble. */
export function tuningClef(tuning: readonly number[]): 'bass' | 'treble' {
	return Math.max(...tuning) < 52 ? 'bass' : 'treble';
}

const FRET_COUNTS: readonly number[] = [21, 22, 24];

function validTuning(tuning: readonly number[]): boolean {
	return (
		tuning.length >= 1 &&
		tuning.length <= 8 &&
		tuning.every((midi) => Number.isInteger(midi) && midi >= 0 && midi <= 103)
	);
}

function validFretCount(fretCount: number): fretCount is FretCount {
	return FRET_COUNTS.includes(fretCount);
}

/** Return every position from the open string through the requested fret. */
export function allPositions(tuning: readonly number[], fretCount: FretCount): FretPosition[] {
	if (!validTuning(tuning) || !validFretCount(fretCount)) return [];
	return tuning.flatMap((openMidi, stringIndex) =>
		Array.from({ length: fretCount + 1 }, (_, fret) => ({
			stringIndex,
			fret,
			midi: openMidi + fret
		}))
	);
}

/** Filter positions by pitch class; eligibility is octave independent. */
export function eligiblePositions(
	tuning: readonly number[],
	fretCount: FretCount,
	eligibleNotes: readonly number[],
	scope: PositionScope = {}
): FretPosition[] {
	const eligible = new Set(eligibleNotes.filter(Number.isFinite).map(normalizePitchClass));
	return allPositions(tuning, fretCount).filter(({ stringIndex, fret, midi }) => {
		const octave = Math.floor(midi / 12) - 1;
		return (
			eligible.has(midi % 12) &&
			(scope.octaveLo === undefined || octave >= scope.octaveLo) &&
			(scope.octaveHi === undefined || octave <= scope.octaveHi) &&
			(scope.stringIndices === undefined || scope.stringIndices.includes(stringIndex)) &&
			(scope.fretLo === undefined || fret >= scope.fretLo) &&
			(scope.fretHi === undefined || fret <= scope.fretHi)
		);
	});
}

/** Pick one position uniformly, allowing the same position on successive calls. */
export function pickPosition(
	positions: readonly FretPosition[],
	random: () => number = Math.random
): FretPosition | null {
	if (positions.length === 0) return null;
	const draw = random();
	const index = Math.min(positions.length - 1, Math.max(0, Math.floor(draw * positions.length)));
	return positions[index];
}

/** Convert a MIDI number to a staff note key, such as `c#/4`, under a key's spelling. */
export function notationKey(midi: number, spelling: Spelling): string {
	if (!Number.isInteger(midi) || midi < 0 || midi > 127) return '';
	return midiLabel(midi, spelling)
		.toLowerCase()
		.replace('♯', '#')
		.replace('♭', 'b')
		.replace(/-?\d+$/, '/$&');
}
