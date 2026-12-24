import { beforeEach, describe, expect, it } from 'bun:test';
import {
	MAX_ANSWERS,
	clearHistory,
	dayLabel,
	loadAnswers,
	loadSets,
	rightShare,
	saveAnswer,
	saveSet,
	shareBySubject,
	weakestSubjects,
	type AnswerRecord
} from './practice-history.ts';

function memoryStorage(): Storage {
	const values = new Map<string, string>();
	return {
		getItem: (key) => values.get(key) ?? null,
		setItem: (key, value) => void values.set(key, value),
		removeItem: (key) => void values.delete(key),
		clear: () => values.clear(),
		key: (index) => [...values.keys()][index] ?? null,
		get length() {
			return values.size;
		}
	};
}

function answer(subject: string, given = subject, at = 1): AnswerRecord {
	return {
		at,
		responseTime: 900,
		subject,
		answer: given,
		correct: subject === given,
		subjectNotes: [60],
		answerNotes: [62]
	};
}

let storage: Storage;
beforeEach(() => {
	storage = memoryStorage();
});

describe('answers', () => {
	it('keeps each drill apart', () => {
		saveAnswer('ear-training', answer('4', '7'), storage);
		saveAnswer('chord-training', answer('min'), storage);
		expect(loadAnswers('ear-training', storage)).toEqual([answer('4', '7')]);
		expect(loadAnswers('chord-training', storage)).toHaveLength(1);
		expect(loadAnswers('fretboard', storage)).toEqual([]);
	});

	it('keeps only the most recent answers', () => {
		for (let at = 0; at <= MAX_ANSWERS; at++)
			saveAnswer('fretboard', answer('0', '0', at), storage);
		const answers = loadAnswers('fretboard', storage);
		expect(answers).toHaveLength(MAX_ANSWERS);
		expect(answers[0]?.at).toBe(1);
	});

	it('skips malformed entries and survives malformed storage', () => {
		storage.setItem('hemitone:answers:ear-training', JSON.stringify([answer('4'), { at: 'now' }]));
		expect(loadAnswers('ear-training', storage)).toHaveLength(1);
		storage.setItem('hemitone:answers:ear-training', '{');
		expect(loadAnswers('ear-training', storage)).toEqual([]);
	});

	it('does nothing without storage', () => {
		saveAnswer('ear-training', answer('4'), null);
		expect(loadAnswers('ear-training', null)).toEqual([]);
	});
});

describe('sets', () => {
	const set = { at: 1, drill: 'ear-training', summary: 'Chromatic', right: 16, total: 20 } as const;

	it('lists one drill, newest first', () => {
		saveSet(set, storage);
		saveSet({ ...set, at: 2, drill: 'fretboard' }, storage);
		saveSet({ ...set, at: 3 }, storage);
		expect(loadSets('ear-training', storage).map((entry) => entry.at)).toEqual([3, 1]);
	});

	it('clears everything', () => {
		saveSet(set, storage);
		saveAnswer('key-signatures', answer('G'), storage);
		clearHistory(storage);
		expect(loadSets('ear-training', storage)).toEqual([]);
		expect(loadAnswers('key-signatures', storage)).toEqual([]);
	});
});

describe('shares', () => {
	it('counts right answers for each subject and finds the weakest', () => {
		const shares = shareBySubject([
			answer('a'),
			answer('b', 'a'),
			answer('b'),
			answer('c', 'a'),
			answer('c', 'a'),
			answer('d', 'a'),
			answer('d'),
			answer('d')
		]);
		expect(shares.get('b')).toEqual({ subject: 'b', right: 1, total: 2, percent: 50 });
		expect(weakestSubjects(shares.values()).map((share) => share.subject)).toEqual(['c', 'b', 'd']);
	});
});

it('names recent days in words', () => {
	const noon = new Date(2026, 11, 23, 12).getTime();
	expect(dayLabel(noon - 3_600_000, noon)).toBe('Today');
	expect(dayLabel(noon - 20 * 3_600_000, noon)).toBe('Yesterday');
	expect(dayLabel(new Date(2026, 11, 3).getTime(), noon)).toBe('Dec 3');
});

it('gives the share of right answers, and none before the first', () => {
	expect(rightShare([])).toBeNull();
	expect(rightShare([answer('0'), answer('0'), answer('0', '1')])).toBe(67);
});
