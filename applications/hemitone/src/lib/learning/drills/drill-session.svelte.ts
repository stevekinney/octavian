/**
 * The loop every Hemitone drill shares: ask, answer, then either move on by itself after a right
 * answer or stop on a miss so the two sounds can be compared, until the set is finished.
 *
 * The session knows nothing about notes, chords or storage. A page supplies the questions and
 * reacts through the callbacks, so the same rules hold for all four drills.
 */

export type DrillPhase = 'idle' | 'ask' | 'right' | 'missed' | 'done';

export type DrillAnswer<Question, Answer> = {
	readonly question: Question;
	readonly answer: Answer;
	readonly correct: boolean;
};

export type DrillTimers = {
	set: (callback: () => void, milliseconds: number) => unknown;
	clear: (handle: unknown) => void;
};

export type DrillSessionOptions<Question, Answer> = {
	/** The next question, or `null` when the settings leave nothing to ask. */
	draw: (answered: readonly DrillAnswer<Question, Answer>[]) => Question | null;
	isCorrect: (question: Question, answer: Answer) => boolean;
	/** Questions in a set. Zero means the set only ends when the person finishes it. */
	setLength: () => number;
	/** How long a right answer stays on screen, in milliseconds. */
	advanceAfter: number;
	onask?: (question: Question) => void;
	onanswer?: (answer: DrillAnswer<Question, Answer>, responseTime: number) => void;
	onfinish?: (answers: readonly DrillAnswer<Question, Answer>[]) => void;
	timers?: DrillTimers;
	now?: () => number;
};

/** The pause between closing the settings and the question they held back. */
export const RELEASE_DELAY = 300;

const BROWSER_TIMERS: DrillTimers = {
	set: (callback, milliseconds) => setTimeout(callback, milliseconds),
	clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>)
};

export class DrillSession<Question, Answer> {
	phase = $state<DrillPhase>('idle');
	question = $state.raw<Question | null>(null);
	answer = $state.raw<Answer | null>(null);
	answers = $state.raw<readonly DrillAnswer<Question, Answer>[]>([]);

	readonly rightCount = $derived(this.answers.filter((entry) => entry.correct).length);
	readonly missedCount = $derived(this.answers.length - this.rightCount);
	/** One based. Zero before the first question. */
	readonly questionNumber = $derived(this.answers.length + (this.phase === 'ask' ? 1 : 0));

	#options: DrillSessionOptions<Question, Answer>;
	#timers: DrillTimers;
	#now: () => number;
	#timer: unknown = null;
	#askedAt = 0;
	#held = false;
	#waiting = false;

	constructor(options: DrillSessionOptions<Question, Answer>) {
		this.#options = options;
		this.#timers = options.timers ?? BROWSER_TIMERS;
		this.#now = options.now ?? Date.now;
	}

	/** True when the next step after this answer is the finished screen. */
	get isLastAnswer(): boolean {
		const length = this.#options.setLength();
		return length > 0 && this.answers.length >= length;
	}

	/** Throw away the current set and ask the first question of a new one. */
	start(): void {
		this.#cancel();
		this.answers = [];
		this.next();
	}

	/** Ask the next question, or finish when the set is complete. */
	next(): void {
		this.#cancel();
		if (this.isLastAnswer) {
			this.finish();
			return;
		}
		const question = this.#options.draw(this.answers);
		this.answer = null;
		this.question = question;
		if (question === null) {
			this.phase = 'idle';
			return;
		}
		this.phase = 'ask';
		this.#askedAt = this.#now();
		this.#options.onask?.(question);
	}

	/** Score an answer. Returns false when no question is open, so callers can just make a sound. */
	guess(answer: Answer): boolean {
		if (this.phase !== 'ask' || this.question === null) return false;
		const correct = this.#options.isCorrect(this.question, answer);
		const entry = { question: this.question, answer, correct };
		this.answer = answer;
		this.answers = [...this.answers, entry];
		this.phase = correct ? 'right' : 'missed';
		this.#options.onanswer?.(entry, Math.max(0, this.#now() - this.#askedAt));
		if (correct) this.#advanceIn(this.#options.advanceAfter);
		return true;
	}

	/** End the set early or at its length. An unanswered question is dropped. */
	finish(): void {
		this.#cancel();
		if (this.phase === 'done') return;
		this.phase = 'done';
		this.#options.onfinish?.(this.answers);
	}

	/** Keep a right answer from moving on while the settings are open. */
	hold(): void {
		this.#held = true;
	}

	release(): void {
		this.#held = false;
		if (!this.#waiting) return;
		this.#waiting = false;
		this.#advanceIn(RELEASE_DELAY);
	}

	dispose(): void {
		this.#cancel();
	}

	#advanceIn(milliseconds: number): void {
		this.#timer = this.#timers.set(() => {
			this.#timer = null;
			if (this.#held) this.#waiting = true;
			else this.next();
		}, milliseconds);
	}

	#cancel(): void {
		if (this.#timer !== null) this.#timers.clear(this.#timer);
		this.#timer = null;
		this.#waiting = false;
	}
}

/** A pair that was confused, most frequent first. */
export type MixUp<Entry> = { readonly entry: Entry; readonly count: number };

/** Group misses by what was asked and what was answered, most frequent first. */
export function groupMixUps<Entry>(
	misses: readonly Entry[],
	identify: (entry: Entry) => string
): MixUp<Entry>[] {
	const groups = new Map<string, { entry: Entry; count: number }>();
	for (const entry of misses) {
		const key = identify(entry);
		const group = groups.get(key);
		if (group) group.count += 1;
		else groups.set(key, { entry, count: 1 });
	}
	return [...groups.values()].toSorted((a, b) => b.count - a.count);
}

/** "once", "twice", "3 times". */
export function timesLabel(count: number): string {
	return count === 1 ? 'once' : count === 2 ? 'twice' : `${count} times`;
}
