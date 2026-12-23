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

export const DRILL_PAGES: Record<
	DrillId,
	{ readonly label: string; readonly noun: string; readonly verb: string }
> = {
	'ear-training': { label: 'Ear training', noun: 'note', verb: 'heard as' },
	'chord-training': { label: 'Chord training', noun: 'chord', verb: 'heard as' },
	'key-signatures': { label: 'Key signatures', noun: 'key', verb: 'read as' },
	fretboard: { label: 'Fretboard', noun: 'note', verb: 'taken for' }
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
	readonly weak: boolean;
};

export function describeProgress(drill: DrillId, answers: readonly AnswerRecord[]) {
	const { noun } = DRILL_PAGES[drill];
	const shares = shareBySubject(answers);
	const weakest = weakestSubjects(shares.values()).map((share) => share.subject);
	const names = weakest.map((subject, index) => {
		const name = subjectName(drill, subject);
		// "Dominant seventh and minor": a chord with no root is an ordinary word in a sentence.
		const isWord = drill === 'chord-training' && !subject.includes(':');
		return isWord && index > 0 ? name.toLowerCase() : name;
	});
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
		weak: weakest.includes(subject)
	}));
	return {
		headline: names.length
			? `${listOf(names)} ${names.length === 1 ? 'needs' : 'need'} the most work`
			: `Every ${noun} right so far`,
		detail: `Share of each ${noun} you named correctly, ${answers.length === 1 ? '1 answer' : `last ${answers.length} answers`}`,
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
