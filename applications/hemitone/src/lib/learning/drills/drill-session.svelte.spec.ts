import { describe, expect, it } from 'bun:test';
import { DrillSession, RELEASE_DELAY, groupMixUps, timesLabel } from './drill-session.svelte.ts';

/** A session over the numbers 1, 2, 3… with a clock and timers the test moves by hand. */
function createHarness(length = 3, available = true) {
	let time = 0;
	let scheduled: { callback: () => void; at: number }[] = [];
	const asked: number[] = [];
	const responses: number[] = [];
	const finished: number[] = [];
	const settings = { length, available };
	const session = new DrillSession<number, number>({
		draw: (answered) => (settings.available ? answered.length + 1 : null),
		isCorrect: (question, answer) => question === answer,
		setLength: () => settings.length,
		advanceAfter: 1200,
		onask: (question) => asked.push(question),
		onanswer: (_, responseTime) => responses.push(responseTime),
		onfinish: (answers) => finished.push(answers.length),
		now: () => time,
		timers: {
			set: (callback, milliseconds) => {
				const entry = { callback, at: time + milliseconds };
				scheduled.push(entry);
				return entry;
			},
			clear: (handle) => {
				scheduled = scheduled.filter((entry) => entry !== handle);
			}
		}
	});
	const pass = (milliseconds: number) => {
		time += milliseconds;
		const due = scheduled.filter((entry) => entry.at <= time);
		scheduled = scheduled.filter((entry) => entry.at > time);
		for (const entry of due) entry.callback();
	};
	return { session, settings, pass, asked, responses, finished };
}

describe('DrillSession', () => {
	it('moves on by itself after a right answer', () => {
		const { session, pass, asked, responses } = createHarness();
		session.start();
		pass(400);
		expect(session.guess(1)).toBe(true);
		expect(session.phase).toBe('right');
		expect(responses).toEqual([400]);
		pass(1199);
		expect(session.phase).toBe('right');
		pass(1);
		expect(session.phase).toBe('ask');
		expect(asked).toEqual([1, 2]);
	});

	it('waits on a miss until told to go on, and scores nothing meanwhile', () => {
		const { session, pass } = createHarness();
		session.start();
		session.guess(9);
		pass(60_000);
		expect(session.phase).toBe('missed');
		expect(session.guess(1)).toBe(false);
		expect(session.answers).toHaveLength(1);
		session.next();
		expect(session.question).toBe(2);
		expect(session.questionNumber).toBe(2);
	});

	it('finishes at the set length and reports it once', () => {
		const { session, finished } = createHarness(2);
		session.start();
		session.guess(9);
		expect(session.isLastAnswer).toBe(false);
		session.next();
		session.guess(9);
		expect(session.isLastAnswer).toBe(true);
		session.next();
		session.finish();
		expect(session.phase).toBe('done');
		expect(finished).toEqual([2]);
	});

	it('never ends by itself without a limit', () => {
		const { session, pass } = createHarness(0);
		session.start();
		for (let question = 1; question <= 50; question++) {
			session.guess(question);
			pass(1200);
		}
		expect(session.phase).toBe('ask');
		expect(session.rightCount).toBe(50);
	});

	it('drops the open question when a set is finished early, and cancels the timer', () => {
		const { session, pass, finished } = createHarness();
		session.start();
		session.guess(1);
		session.finish();
		pass(5000);
		expect(session.phase).toBe('done');
		expect(finished).toEqual([1]);
	});

	it('holds the next question while the settings are open', () => {
		const { session, pass } = createHarness();
		session.start();
		session.guess(1);
		session.hold();
		pass(5000);
		expect(session.phase).toBe('right');
		session.release();
		pass(RELEASE_DELAY);
		expect(session.phase).toBe('ask');
	});

	it('does not skip ahead when the settings close before the answer has been seen', () => {
		const { session, pass } = createHarness();
		session.start();
		session.guess(1);
		session.hold();
		pass(600);
		session.release();
		pass(599);
		expect(session.phase).toBe('right');
		pass(1);
		expect(session.phase).toBe('ask');
	});

	it('goes idle when the settings leave nothing to ask, keeping the answers', () => {
		const { session, settings } = createHarness();
		session.start();
		session.guess(9);
		settings.available = false;
		session.next();
		expect(session.phase).toBe('idle');
		expect(session.question).toBeNull();
		expect(session.answers).toHaveLength(1);
	});

	it('restarts part-way without moving on by itself or reporting the set', () => {
		const { session, pass, asked, finished } = createHarness();
		session.start();
		session.guess(1);
		pass(600);
		session.start();
		pass(5000);
		expect(session.phase).toBe('ask');
		expect(session.questionNumber).toBe(1);
		expect(asked).toEqual([1, 1]);
		expect(finished).toEqual([]);
	});

	it('clears the last set when a new one starts', () => {
		const { session } = createHarness();
		session.start();
		session.guess(9);
		session.start();
		expect(session.answers).toHaveLength(0);
		expect(session.answer).toBeNull();
		expect(session.phase).toBe('ask');
	});
});

describe('groupMixUps', () => {
	it('counts repeats and puts the most frequent first', () => {
		expect(groupMixUps(['a', 'b', 'b'], (entry) => entry)).toEqual([
			{ entry: 'b', count: 2 },
			{ entry: 'a', count: 1 }
		]);
	});
});

it('says how often in words', () => {
	expect([1, 2, 3].map(timesLabel)).toEqual(['once', 'twice', '3 times']);
});
