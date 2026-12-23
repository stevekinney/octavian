/**
 * What the Progress page reads: every scored answer and every finished set, kept in this browser
 * only. Answers live under one key per drill, so a long run of one never pushes out another.
 */

import { isRecord, loadJSON, localStorageOrNull, removeKey, saveJSON } from '../../persistence.ts';

export const DRILLS = ['ear-training', 'chord-training', 'key-signatures', 'fretboard'] as const;
export type DrillId = (typeof DRILLS)[number];

export type AnswerRecord = {
	/** When it was answered, in milliseconds since 1970. */
	readonly at: number;
	/** How long the answer took, in milliseconds. */
	readonly responseTime: number;
	/** What was asked, in the drill's own identifiers, such as a pitch class or a chord suffix. */
	readonly subject: string;
	readonly answer: string;
	readonly correct: boolean;
	/** MIDI notes to play each side back with. */
	readonly subjectNotes: readonly number[];
	readonly answerNotes: readonly number[];
};

export type SetRecord = {
	readonly at: number;
	readonly drill: DrillId;
	/** The settings line the set was played with, such as "Chromatic, octave 4". */
	readonly summary: string;
	readonly right: number;
	readonly total: number;
};

export const MAX_ANSWERS = 500;
export const MAX_SETS = 100;
const SETS_KEY = 'hemitone:sets';
const answersKey = (drill: DrillId) => `hemitone:answers:${drill}`;

function isCount(value: unknown): value is number {
	return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}
function isMidiList(value: unknown): value is number[] {
	return (
		Array.isArray(value) && value.every((note) => Number.isInteger(note) && note >= 0 && note < 128)
	);
}

export function isAnswerRecord(value: unknown): value is AnswerRecord {
	return (
		isRecord(value) &&
		isCount(value.at) &&
		isCount(value.responseTime) &&
		typeof value.subject === 'string' &&
		typeof value.answer === 'string' &&
		typeof value.correct === 'boolean' &&
		isMidiList(value.subjectNotes) &&
		isMidiList(value.answerNotes)
	);
}

export function isSetRecord(value: unknown): value is SetRecord {
	return (
		isRecord(value) &&
		isCount(value.at) &&
		DRILLS.includes(value.drill as DrillId) &&
		typeof value.summary === 'string' &&
		isCount(value.right) &&
		isCount(value.total) &&
		value.right <= value.total
	);
}

/** One malformed entry is skipped rather than losing the rest. */
function loadList<Entry>(
	storage: Storage | null,
	key: string,
	isEntry: (value: unknown) => value is Entry
): Entry[] {
	const isList = (value: unknown): value is unknown[] => Array.isArray(value);
	return loadJSON<unknown[]>(storage, key, [], isList).filter(isEntry);
}

export function loadAnswers(drill: DrillId, storage = localStorageOrNull()): AnswerRecord[] {
	return loadList(storage, answersKey(drill), isAnswerRecord);
}

export function saveAnswer(
	drill: DrillId,
	answer: AnswerRecord,
	storage = localStorageOrNull()
): void {
	saveJSON(
		storage,
		answersKey(drill),
		[...loadAnswers(drill, storage), answer].slice(-MAX_ANSWERS)
	);
}

/** Finished sets of one drill, newest first. */
export function loadSets(drill: DrillId, storage = localStorageOrNull()): SetRecord[] {
	return loadList(storage, SETS_KEY, isSetRecord)
		.filter((set) => set.drill === drill)
		.toReversed();
}

export function saveSet(set: SetRecord, storage = localStorageOrNull()): void {
	saveJSON(storage, SETS_KEY, [...loadList(storage, SETS_KEY, isSetRecord), set].slice(-MAX_SETS));
}

/** Forget the answers and sets of every drill. */
export function clearHistory(storage = localStorageOrNull()): void {
	for (const drill of DRILLS) removeKey(storage, answersKey(drill));
	removeKey(storage, SETS_KEY);
}

export type SubjectShare = {
	readonly subject: string;
	readonly right: number;
	readonly total: number;
	/** Whole percent answered correctly. */
	readonly percent: number;
};

/** Right answers out of a hundred, or `null` before the first one. */
export function rightShare(answers: readonly AnswerRecord[]): number | null {
	if (answers.length === 0) return null;
	return Math.round((answers.filter((answer) => answer.correct).length / answers.length) * 100);
}

/** The share answered correctly for each subject that has been asked. */
export function shareBySubject(answers: readonly AnswerRecord[]): Map<string, SubjectShare> {
	const shares = new Map<string, SubjectShare>();
	for (const { subject, correct } of answers) {
		const previous = shares.get(subject);
		const right = (previous?.right ?? 0) + (correct ? 1 : 0);
		const total = (previous?.total ?? 0) + 1;
		shares.set(subject, { subject, right, total, percent: Math.round((right / total) * 100) });
	}
	return shares;
}

/** Up to three subjects below 100 percent, weakest first. */
export function weakestSubjects(shares: Iterable<SubjectShare>, limit = 3): SubjectShare[] {
	return [...shares]
		.filter((share) => share.right < share.total)
		.toSorted((a, b) => a.right / a.total - b.right / b.total || b.total - a.total)
		.slice(0, limit);
}

/** "Today", "Yesterday", or a short date. */
export function dayLabel(at: number, now = Date.now()): string {
	const startOfDay = (time: number) => new Date(time).setHours(0, 0, 0, 0);
	const days = Math.round((startOfDay(now) - startOfDay(at)) / 86_400_000);
	if (days <= 0) return 'Today';
	if (days === 1) return 'Yesterday';
	return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(at);
}
