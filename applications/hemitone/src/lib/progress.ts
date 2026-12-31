/** Turns saved answers into what the Progress page says and draws. */

import { savedChordName } from './chord-comparison.ts';
import { KEY_CARDS } from './key-signatures.ts';
import {
	DRILLS,
	focusAddress,
	groupMixUps,
	shareBySubject,
	weakestSubjects,
	type AnswerRecord,
	type DrillId
} from './learning/drills/index.ts';
import { pitchClassName } from './music.ts';

export const DRILL_PAGES: Record<DrillId, { readonly label: string; readonly noun: string }> = {
	'ear-training': { label: 'Ear training', noun: 'note' },
	'chord-training': { label: 'Chord training', noun: 'chord' },
	'key-signatures': { label: 'Key signatures', noun: 'key' },
	fretboard: { label: 'Fretboard', noun: 'note' }
};

export function drillFrom(url: URL): DrillId {
	const requested = url.searchParams.get('drill');
	return DRILLS.find((drill) => drill === requested) ?? 'ear-training';
}

/** The printed name of a saved subject. */
export function subjectName(drill: DrillId, subject: string): string {
	if (drill === 'chord-training') return savedChordName(subject);
	if (drill === 'key-signatures')
		return KEY_CARDS.find((card) => card.id === subject)?.name ?? subject;
	const pitchClass = Number(subject);
	return Number.isInteger(pitchClass) && pitchClass >= 0 && pitchClass < 12
		? pitchClassName(pitchClass, 'sharp')
		: subject;
}

/** What every bar stands for, in an order that never moves: only chords depend on what was asked. */
function subjectsOf(drill: DrillId, answers: readonly AnswerRecord[]): string[] {
	if (drill === 'key-signatures') return KEY_CARDS.map((card) => card.id);
	if (drill !== 'chord-training') return Array.from({ length: 12 }, (_, note) => String(note));
	return [...new Set(answers.map((answer) => answer.subject))].toSorted((a, b) =>
		savedChordName(a).localeCompare(savedChordName(b))
	);
}

/** "Chromatic, octave 4, 12 notes" → what was practiced, then how. */
export function splitSummary(summary: string): { scope: string; settings: string[] } {
	const [scope = '', first, ...rest] = summary.split(', ');
	return {
		scope,
		settings: first ? [first.charAt(0).toUpperCase() + first.slice(1), ...rest] : []
	};
}

/** "A♯", "A♯ and E", "A♯, E and G" */
export function listOf(names: readonly string[]): string {
	return names.length < 2
		? (names[0] ?? '')
		: `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

export type ProgressBar = {
	readonly subject: string;
	readonly name: string;
	/** `null` when it has not come up yet. */
	readonly percent: number | null;
	readonly total: number;
	/** Its place among the few that need the most work, or `null`. */
	readonly weakness: number | null;
};

export function describeProgress(drill: DrillId, answers: readonly AnswerRecord[]) {
	const { noun } = DRILL_PAGES[drill];
	const shares = shareBySubject(answers);
	const weakest = weakestSubjects(shares.values()).map((share) => share.subject);
	const names = weakest.map((subject) => subjectName(drill, subject));
	const mixUps = groupMixUps(
		answers.filter((answer) => !answer.correct),
		(answer) => `${answer.subject}/${answer.answer}`
	);
	// One note alone is not a question, so bring what it was mistaken for.
	const practice =
		weakest.length === 1
			? [...weakest, ...mixUps.slice(0, 2).map(({ entry }) => entry.answer)]
			: weakest;
	const bars: ProgressBar[] = subjectsOf(drill, answers).map((subject) => ({
		subject,
		name: subjectName(drill, subject),
		percent: shares.get(subject)?.percent ?? null,
		total: shares.get(subject)?.total ?? 0,
		weakness: weakest.includes(subject) ? weakest.indexOf(subject) : null
	}));
	return {
		headline:
			names.length === 0
				? `Every ${noun} right so far`
				: // Chord names are too long for a sentence, and the chart under it starts with them.
					drill === 'chord-training'
					? `Your weakest ${names.length === 1 ? noun : `${noun}s`}`
					: `${listOf(names)} ${names.length === 1 ? 'needs' : 'need'} the most work`,
		detail:
			answers.length === 1
				? 'Share correct in 1 answer so far'
				: `Share correct in your last ${answers.length} answers`,
		bars,
		mixUps,
		practice: practice.length
			? {
					label: `Practice these ${practice.length} ${noun}s`,
					href: focusAddress(`/${drill}`, practice)
				}
			: null
	};
}
