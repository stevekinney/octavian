/** The three fretboard exercises: name a marked note, find a named one, find a written one. */

import {
	STANDARD_TUNING,
	eligiblePositions,
	sameTuning,
	tuningName,
	type FretCount,
	type FretPosition
} from './fretboard.ts';
import { keyById, keyName, pitchClassName, type KeyDefinition } from './music.ts';
import { ALL_NOTES, DEFAULT_SET_LENGTH, countOf, octavesLabel } from './practice-scope.ts';

export const EXERCISES = [
	{ id: 'name', label: 'Name the note', href: '/fretboard' },
	{ id: 'find', label: 'Find the note', href: '/fretboard?exercise=find' },
	{ id: 'read', label: 'Read the note', href: '/fretboard?exercise=read' }
] as const;
export type Exercise = (typeof EXERCISES)[number]['id'];

export function exerciseFrom(url: URL): Exercise {
	const requested = url.searchParams.get('exercise');
	return EXERCISES.find((exercise) => exercise.id === requested)?.id ?? 'name';
}

export type FretboardSettings = {
	readonly keyId: string;
	readonly notes: readonly number[];
	readonly tuning: readonly number[];
	readonly fretCount: FretCount;
	readonly frets: readonly [number, number];
	/** String indexes, low to high. `null` is every string, whatever the tuning has. */
	readonly strings: readonly number[] | null;
	/** `null` is every octave the neck reaches. */
	readonly octaves: readonly number[] | null;
	readonly setLength: number;
};

export const DEFAULT_FRETBOARD_SETTINGS: FretboardSettings = {
	keyId: 'chromatic',
	notes: ALL_NOTES,
	tuning: STANDARD_TUNING,
	fretCount: 22,
	frets: [0, 12],
	strings: null,
	octaves: null,
	setLength: DEFAULT_SET_LENGTH
};

/** The settings that were in force when a question was asked, so changing them leaves it alone. */
export type FretQuestion = {
	readonly position: FretPosition;
	readonly settings: FretboardSettings;
};

const octaveOf = (midi: number) => Math.floor(midi / 12) - 1;

/** Every octave a note on this neck can fall in. */
export function neckOctaves({ tuning, fretCount }: FretboardSettings): number[] {
	const lowest = octaveOf(Math.min(...tuning));
	const highest = octaveOf(Math.max(...tuning) + fretCount);
	return Array.from({ length: highest - lowest + 1 }, (_, index) => lowest + index);
}

export function chosenStrings({ strings, tuning }: FretboardSettings): readonly number[] {
	return strings ?? tuning.map((_, index) => index);
}

/** Positions inside the settings that hold one of these notes. */
export function positionsInRange(
	settings: FretboardSettings,
	notes: readonly number[] = settings.notes
): FretPosition[] {
	return eligiblePositions(settings.tuning, settings.fretCount, notes, {
		fretLo: settings.frets[0],
		fretHi: settings.frets[1],
		stringIndices: chosenStrings(settings)
	}).filter(
		(position) => settings.octaves === null || settings.octaves.includes(octaveOf(position.midi))
	);
}

/**
 * Where a guessed name would have been: the nearest such note on the string that was marked, so
 * the mistake can be seen and heard beside the answer.
 */
export function guessedPosition(
	{ position, settings }: FretQuestion,
	pitchClass: number
): FretPosition {
	const distance = ((pitchClass - (position.midi % 12) + 18) % 12) - 6;
	const near = position.fret + distance;
	const fret = near < 0 ? near + 12 : near > settings.fretCount ? near - 12 : near;
	return {
		stringIndex: position.stringIndex,
		fret,
		midi: position.midi + fret - position.fret
	};
}

/** Nothing left of a choice means "all" again. A choice that was already empty stays empty. */
function stillAvailable(
	chosen: readonly number[] | null,
	available: readonly number[]
): readonly number[] | null {
	if (!chosen?.length) return chosen;
	const left = chosen.filter((value) => available.includes(value));
	return left.length ? allOrSome(left, available.length) : null;
}

/**
 * Change the tuning or fret count and keep every other choice that still makes sense. Strings come
 * and go at the low end, so a chosen string is followed by its place from the top.
 */
export function withNeck(
	settings: FretboardSettings,
	neck: Partial<Pick<FretboardSettings, 'tuning' | 'fretCount'>>
): FretboardSettings {
	const next = { ...settings, ...neck };
	const added = next.tuning.length - settings.tuning.length;
	const kept = settings.strings?.map((index) => index + added) ?? null;
	const lower = Array.from({ length: Math.max(0, added) }, (_, index) => index);
	const strings = stillAvailable(
		kept?.length ? [...lower, ...kept] : kept,
		next.tuning.map((_, index) => index)
	);
	const octaves = stillAvailable(next.octaves, neckOctaves(next));
	return {
		...next,
		strings,
		octaves,
		frets: [Math.min(next.frets[0], next.fretCount), Math.min(next.frets[1], next.fretCount)]
	};
}

/** Turn a full selection back into "all", so it survives a change of tuning. */
export function allOrSome(chosen: readonly number[], available: number): readonly number[] | null {
	return chosen.length === available ? null : chosen;
}

/** "frets 0 to 12", or "fret 5". */
export function fretsLabel([low, high]: readonly [number, number]): string {
	return low === high ? `fret ${low}` : `frets ${low} to ${high}`;
}

/** "Chromatic, frets 0 to 12, all strings", then the tuning when it is not the standard one. */
export function fretboardSummary(
	settings: FretboardSettings,
	mixed: boolean,
	saved: Parameters<typeof tuningName>[1] = []
): string {
	const tuning = tuningName(settings.tuning, saved);
	return [
		mixed ? 'Notes you mixed up' : keyName(keyById(settings.keyId)),
		fretsLabel(settings.frets),
		settings.strings === null ? 'all strings' : countOf(settings.strings.length, 'string'),
		settings.octaves === null ? '' : octavesLabel(settings.octaves),
		sameTuning(settings.tuning, STANDARD_TUNING)
			? ''
			: tuning === 'Custom'
				? 'custom tuning'
				: tuning
	]
		.filter(Boolean)
		.join(', ');
}

/** The note to look for, both ways when the key does not choose one. */
export function targetName(midi: number, key: KeyDefinition): string {
	return pitchClassName(midi % 12, key.spelling);
}
