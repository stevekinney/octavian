/** Ear training: hear one note, name it. The rules, apart from the page that shows them. */

import type { DrillAnswer } from './learning/drills/index.ts';
import { pickOne, type Random } from './learning/drills/seeded-random.ts';
import { KEYS, keyById, keyName, type Pitch } from './music.ts';
import { isRecord } from './persistence.ts';
import {
	ALL_NOTES,
	DEFAULT_SET_LENGTH,
	SET_LENGTHS,
	countOf,
	octavesLabel
} from './practice-scope.ts';

export const EAR_SETTINGS_KEY = 'hemitone:ear-training';
export const EAR_OCTAVES: readonly number[] = [2, 3, 4, 5, 6];

export type EarSettings = {
	keyId: string;
	notes: number[];
	octaves: number[];
	setLength: number;
};

export const DEFAULT_EAR_SETTINGS: EarSettings = {
	keyId: 'chromatic',
	notes: [...ALL_NOTES],
	octaves: [4],
	setLength: DEFAULT_SET_LENGTH
};

function isListFrom(value: unknown, allowed: readonly number[]): value is number[] {
	return Array.isArray(value) && value.every((entry) => allowed.includes(entry as number));
}

export function isEarSettings(value: unknown): value is EarSettings {
	return (
		isRecord(value) &&
		KEYS.some((key) => key.id === value.keyId) &&
		isListFrom(value.notes, ALL_NOTES) &&
		isListFrom(value.octaves, EAR_OCTAVES) &&
		SET_LENGTHS.some((length) => length.value === value.setLength)
	);
}

export type EarAnswer = DrillAnswer<Pitch, number>;

export function drawNote(
	{ notes, octaves }: Pick<EarSettings, 'notes' | 'octaves'>,
	random: Random
): Pitch | null {
	const pc = pickOne(notes, random);
	const octave = pickOne(octaves, random);
	return pc === null || octave === null ? null : { pc, octave };
}

/** "Chromatic, octave 4, 12 notes". A set of missed notes says so in place of its key. */
export function earSummary(settings: EarSettings, mixed: boolean): string {
	const scope = mixed ? 'Notes you mixed up' : keyName(keyById(settings.keyId));
	return `${scope}, ${octavesLabel(settings.octaves)}, ${countOf(settings.notes.length, 'note')}`;
}

/** Notes asked at least once and never missed, low to high. */
export function cleanNotes(answers: readonly EarAnswer[]): number[] {
	const missed = new Set(
		answers.filter((entry) => !entry.correct).map((entry) => entry.question.pc)
	);
	const asked = new Set(answers.map((entry) => entry.question.pc));
	return [...asked].filter((note) => !missed.has(note)).toSorted((a, b) => a - b);
}

/** Every note on either side of a miss, low to high. */
export function mixedUpNotes(answers: readonly EarAnswer[]): number[] {
	const notes = answers
		.filter((entry) => !entry.correct)
		.flatMap((entry) => [entry.question.pc, entry.answer]);
	return [...new Set(notes)].toSorted((a, b) => a - b);
}

/** The semitones from one note to another, both ends included. */
export function stepsBetween(from: number, to: number): number[] {
	const direction = Math.sign(to - from);
	return Array.from({ length: Math.abs(to - from) + 1 }, (_, index) => from + index * direction);
}
