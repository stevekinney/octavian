/**
 * Pure music-theory helpers for Hemitone.
 *
 * Pitch classes are integers 0–11 mapping to C…B. Everything here is
 * side-effect free and framework-agnostic so it can be exhaustively unit
 * tested without a DOM or an audio context. Frequencies and scales are
 * derived through `octavian` rather than hand-rolled equal-temperament math.
 */

import { Note, Scale, createMidiKey, midiToFrequency } from 'octavian';
import { majorSignature, type MajorSignature } from './staff.ts';

/** A pitch class: an integer 0–11 where 0 = C and 11 = B. */
export type PitchClass = number;

/** How notes should be spelled: one way for every accidental, or a key's own twelve names. */
export type Spelling = 'sharp' | 'flat' | 'both' | readonly string[];

/** A concrete pitch: a pitch class anchored to a scientific-pitch octave. */
export type Pitch = { pc: PitchClass; octave: number };

/** Sharp spelling of every pitch class, indexed 0–11. */
export const SHARP_NAMES = [
	'C',
	'C♯',
	'D',
	'D♯',
	'E',
	'F',
	'F♯',
	'G',
	'G♯',
	'A',
	'A♯',
	'B'
] as const;

/** Flat spelling of every pitch class, indexed 0–11. */
export const FLAT_NAMES = [
	'C',
	'D♭',
	'D',
	'E♭',
	'E',
	'F',
	'G♭',
	'G',
	'A♭',
	'A',
	'B♭',
	'B'
] as const;

/** The five accidental (black-key) pitch classes. */
export const BLACK_PITCH_CLASSES: ReadonlySet<PitchClass> = new Set([1, 3, 6, 8, 10]);

/** The intervals, in semitones, that make up a major scale. */
export const MAJOR_SCALE_INTERVALS = [0, 2, 4, 5, 7, 9, 11] as const;

/** The seven natural pitch classes, in left-to-right white-key order. */
export const WHITE_PITCH_CLASSES = [0, 2, 4, 5, 7, 9, 11] as const;

export type ModeName =
	'major' | 'dorian' | 'phrygian' | 'lydian' | 'mixolydian' | 'aeolian' | 'locrian';

export const MODES: readonly { value: ModeName; label: string }[] = [
	{ value: 'major', label: 'Major' },
	{ value: 'dorian', label: 'Dorian' },
	{ value: 'phrygian', label: 'Phrygian' },
	{ value: 'lydian', label: 'Lydian' },
	{ value: 'mixolydian', label: 'Mixolydian' },
	{ value: 'aeolian', label: 'Natural minor (Aeolian)' },
	{ value: 'locrian', label: 'Locrian' }
] as const;

/** A selectable tonic and diatonic mode, or the chromatic "no key" option. */
export type KeyDefinition = {
	/** Stable identifier used in persistence and `<Select>` options. */
	id: string;
	/** Human-facing label, e.g. "B♭ Major" or "Chromatic". */
	label: string;
	/** Compact label for the header meta line, e.g. "C" or "Chromatic". */
	short: string;
	/** The tonic pitch class, or `null` for Chromatic. */
	tonicPc: PitchClass | null;
	/** Which spelling the keyboard and chips should use. */
	spelling: Spelling;
	mode: ModeName;
	/** The major key signature used to notate this mode. */
	signature: MajorSignature;
};

/** The roots to choose from, each with its major key's sharps (positive) or flats (negative). */
const ROOT_DEFINITIONS = [
	['C', 0, 0],
	['G', 7, 1],
	['D', 2, 2],
	['A', 9, 3],
	['E', 4, 4],
	['B', 11, 5],
	['F', 5, -1],
	['F#', 6, 6],
	['Bb', 10, -2],
	['Eb', 3, -3],
	['Ab', 8, -4],
	['Db', 1, -5]
] as const satisfies readonly [string, PitchClass, number][];

/** Sharps each mode adds to the signature of the major key on the same root. */
const MODE_SHARPS: Record<ModeName, number> = {
	major: 0,
	dorian: -2,
	phrygian: -4,
	lydian: 1,
	mixolydian: -1,
	aeolian: -3,
	locrian: -5
};

/**
 * The twelve note names under a signature. The scale uses each of the seven letters once, so F♯
 * major has E♯ and never F. The other five notes lean the way the signature does.
 */
function namesInSignature(count: number): readonly string[] {
	const names: string[] = [...(count < 0 ? FLAT_NAMES : SHARP_NAMES)];
	[...'CDEFGAB'].forEach((letter, index) => {
		const order = 'FCGDAEB'.indexOf(letter);
		const shift = order < count ? 1 : 6 - order < -count ? -1 : 0;
		names[normalizePitchClass(WHITE_PITCH_CLASSES[index]! + shift)] =
			letter + (shift > 0 ? '♯' : shift < 0 ? '♭' : '');
	});
	return names;
}

function makeKey(root: (typeof ROOT_DEFINITIONS)[number], mode: ModeName): KeyDefinition {
	const [rootId, tonicPc, majorCount] = root;
	// No signature has eight flats, so D♭ natural minor is written as C♯ natural minor.
	const wanted = majorCount + MODE_SHARPS[mode];
	const count = wanted < -7 ? wanted + 12 : wanted;
	const spelling = namesInSignature(count);
	const short = spelling[tonicPc]!;
	return {
		id: mode === 'major' ? rootId : `${rootId}:${mode}`,
		label: `${short} ${MODES.find((entry) => entry.value === mode)!.label}`,
		short,
		tonicPc,
		spelling,
		mode,
		signature: majorSignature(count)
	};
}

const CHROMATIC_KEY: KeyDefinition = {
	id: 'chromatic',
	label: 'Chromatic',
	short: 'Chromatic',
	tonicPc: null,
	spelling: 'both',
	mode: 'major',
	signature: 'C'
};

export const ROOT_KEYS: readonly KeyDefinition[] = [
	CHROMATIC_KEY,
	...ROOT_DEFINITIONS.map((root) => makeKey(root, 'major'))
];

export const KEYS: readonly KeyDefinition[] = [
	CHROMATIC_KEY,
	...ROOT_DEFINITIONS.flatMap((root) => MODES.map(({ value }) => makeKey(root, value)))
];

const KEYS_BY_ID = new Map(KEYS.map((key) => [key.id, key]));

/** Look up a key definition by id, falling back to Chromatic for unknown ids. */
export function keyById(id: string): KeyDefinition {
	const normalizedId = id.endsWith(':major') ? id.slice(0, -':major'.length) : id;
	return KEYS_BY_ID.get(normalizedId) ?? CHROMATIC_KEY;
}

export function modeForKey(key: KeyDefinition): ModeName {
	return key.mode;
}

/** Wrap any integer into the 0–11 pitch-class range. */
export function normalizePitchClass(value: number): PitchClass {
	return ((Math.trunc(value) % 12) + 12) % 12;
}

/** True if the pitch class is a black (accidental) key. */
export function isBlackPitchClass(pc: PitchClass): boolean {
	return BLACK_PITCH_CLASSES.has(normalizePitchClass(pc));
}

/**
 * The pitch classes of the major scale built on `tonicPc`, in ascending order
 * starting from the tonic. Uses `octavian` so the diatonic spelling logic stays
 * in the library, then maps each spelled note back to its pitch class.
 */
export function majorScalePitchClasses(tonicPc: PitchClass): PitchClass[] {
	const tonic = normalizePitchClass(tonicPc);
	return Scale.create(Note.fromMidi(createMidiKey(60 + tonic)), 'major').notes.map(
		(note) => note.chromaticIndex
	);
}

/** The set of eligible pitch classes for a key — its diatonic major scale. */
export function scalePitchClassSet(key: KeyDefinition): Set<PitchClass> {
	if (key.tonicPc === null) {
		return new Set(Array.from({ length: 12 }, (_, pc) => pc));
	}
	const root = Note.fromMidi(createMidiKey(60 + normalizePitchClass(key.tonicPc)));
	return new Set(Scale.create(root, key.mode).notes.map((note) => note.chromaticIndex));
}

/**
 * The label for a pitch class under a given spelling. `'both'` returns the sharp name —
 * use {@link bothSpellings} when you need the stacked chromatic label.
 */
export function noteLabel(pc: PitchClass, spelling: Spelling): string {
	const index = normalizePitchClass(pc);
	if (typeof spelling !== 'string') return spelling[index]!;
	return spelling === 'flat' ? FLAT_NAMES[index] : SHARP_NAMES[index];
}

/**
 * Both enharmonic spellings of a pitch class, sharp first. For natural pitch
 * classes the two entries are identical (e.g. `['C', 'C']`); callers can detect
 * that to render a single label.
 */
export function bothSpellings(pc: PitchClass): [sharp: string, flat: string] {
	const index = normalizePitchClass(pc);
	return [SHARP_NAMES[index], FLAT_NAMES[index]];
}

/** The MIDI number for a pitch in scientific pitch notation (C4 = 60). */
export function pitchToMidi(pitch: Pitch): number {
	return (pitch.octave + 1) * 12 + normalizePitchClass(pitch.pc);
}

/** The frequency, in Hz, for a pitch — equal temperament, A4 = 440. */
export function pitchToFrequency(pitch: Pitch): number {
	return midiToFrequency(createMidiKey(pitchToMidi(pitch)));
}

/** Format a pitch for display, e.g. `{ pc: 1, octave: 4 }` → "C♯4". */
export function formatPitch(pitch: Pitch, spelling: Spelling): string {
	const name = noteLabel(pitch.pc, spelling);
	// The octave goes with the letter: C♭4 is the B below C4, and B♯3 is C4 itself.
	const crossed = name === 'C♭' ? 1 : name === 'B♯' ? -1 : 0;
	return `${name}${pitch.octave + crossed}`;
}

/** Format a MIDI number, e.g. 61 → "C♯4". */
export function midiLabel(midi: number, spelling: Spelling = 'sharp'): string {
	return formatPitch({ pc: midi % 12, octave: Math.floor(midi / 12) - 1 }, spelling);
}

/** How to say a written name aloud: "E♭4" → "E flat 4". */
export function spokenName(name: string): string {
	return name
		.replaceAll('♯', ' sharp')
		.replaceAll('♭', ' flat')
		.replace(/(\S)(-?\d)/g, '$1 $2')
		.replaceAll(' / ', ' or ');
}

/** Both spellings of a black key when there is no key to choose one, e.g. "A♯ / B♭". */
export function pitchClassName(pc: PitchClass, spelling: Spelling): string {
	const [sharp, flat] = bothSpellings(pc);
	return spelling === 'both' && sharp !== flat ? `${sharp} / ${flat}` : noteLabel(pc, spelling);
}

/** "E♭ major" or "Chromatic", for the middle of a sentence. */
export function keyName(key: KeyDefinition): string {
	if (key.tonicPc === null) return key.label;
	const mode = MODES.find((entry) => entry.value === key.mode)!.label.replace(/ \(.*/, '');
	return `${key.short} ${mode.toLowerCase()}`;
}
