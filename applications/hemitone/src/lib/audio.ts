/**
 * Web Audio synthesis for Hemitone: a vibraphone struck with a mallet and a plucked string. The
 * parameters are pure and unit tested; the node wiring is browser-only and thin. The
 * `AudioContext` is constructed the first time sound is requested, inside a gesture, because
 * browsers suspend one that is created at load.
 */

/** One oscillator in a voice. */
export type Partial = {
	readonly type: OscillatorType;
	/** Multiple of the note's frequency. */
	readonly ratio: number;
	readonly gain: number;
	/** Seconds until it has faded to silence. */
	readonly decay: number;
};

/** A vibraphone bar rings at the note, then at four and ten times it. */
export const MALLET_PARTIALS: readonly Partial[] = [
	{ type: 'sine', ratio: 1, gain: 0.32, decay: 1.8 },
	{ type: 'sine', ratio: 4, gain: 0.07, decay: 0.5 },
	{ type: 'sine', ratio: 10, gain: 0.02, decay: 0.12 }
];

export const STRING_PARTIALS: readonly Partial[] = [
	{ type: 'triangle', ratio: 1, gain: 0.16, decay: 1.7 },
	{ type: 'sawtooth', ratio: 1, gain: 0.025, decay: 0.3 },
	{ type: 'sine', ratio: 2, gain: 0.05, decay: 0.8 }
];

/** Seconds between two notes that are compared. */
export const NOTE_STEP = 0.75;
/** Seconds between two strings of a strum. */
export const STRUM_STEP = 0.045;
const ATTACK = 0.006;
const LEAD = 0.02;

export type Instrument = 'mallet' | 'string';
export type Sound = {
	readonly instrument: Instrument;
	/** Each entry sounds together; entries follow one another. MIDI numbers. */
	readonly notes: readonly (readonly number[])[];
	/** Seconds between entries. */
	readonly step?: number;
};

export type ScheduledPartial = {
	readonly type: OscillatorType;
	readonly frequency: number;
	readonly gain: number;
	readonly start: number;
	readonly end: number;
};

/** Keep a chord about as loud as a single note, and below clipping. */
export function chordGain(noteCount: number): number {
	return noteCount > 0 ? 1 / Math.sqrt(noteCount) : 0;
}

export function midiFrequency(midi: number): number {
	return 440 * 2 ** ((midi - 69) / 12);
}

/** Every oscillator a sound needs, with times relative to now. */
export function scheduleSound({ instrument, notes, step = NOTE_STEP }: Sound): ScheduledPartial[] {
	const partials = instrument === 'mallet' ? MALLET_PARTIALS : STRING_PARTIALS;
	return notes.flatMap((chord, index) => {
		const start = LEAD + index * step;
		const loudness = chordGain(chord.length);
		return chord.flatMap((midi) =>
			partials.map(({ type, ratio, gain, decay }) => ({
				type,
				frequency: midiFrequency(midi) * ratio,
				gain: gain * loudness,
				start,
				end: start + decay
			}))
		);
	});
}

type ActiveVoice = { readonly oscillator: OscillatorNode; readonly gain: GainNode };

/** A thin synthesizer around one `AudioContext`. A new sound cuts off the one before it. */
export class Synth {
	#context: AudioContext;
	#master: GainNode;
	#voices = new Set<ActiveVoice>();

	constructor(context: AudioContext) {
		this.#context = context;
		this.#master = context.createGain();
		this.#master.gain.value = 0.9;
		this.#master.connect(context.destination);
	}

	/**
	 * Wake a context that is not running. Browsers start one suspended until a gesture, and Safari
	 * interrupts one when a call or another app takes the sound.
	 */
	resume(): Promise<void> {
		return this.#context.state === 'running' ? Promise.resolve() : this.#context.resume();
	}

	get context(): AudioContext {
		return this.#context;
	}

	/** Fade out whatever is sounding, quickly enough to be a cut and slowly enough not to click. */
	stop(): void {
		const now = this.#context.currentTime;
		for (const { oscillator, gain } of this.#voices) {
			gain.gain.cancelScheduledValues(now);
			gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
			gain.gain.linearRampToValueAtTime(0, now + 0.05);
			oscillator.stop(now + 0.06);
		}
		this.#voices.clear();
	}

	play(sound: Sound): void {
		this.stop();
		const now = this.#context.currentTime;
		for (const partial of scheduleSound(sound)) {
			const oscillator = this.#context.createOscillator();
			const gain = this.#context.createGain();
			oscillator.type = partial.type;
			oscillator.frequency.value = partial.frequency;
			gain.gain.setValueAtTime(0.0001, now + partial.start);
			gain.gain.exponentialRampToValueAtTime(partial.gain, now + partial.start + ATTACK);
			gain.gain.exponentialRampToValueAtTime(0.0001, now + partial.end);
			oscillator.connect(gain).connect(this.#master);
			oscillator.start(now + partial.start);
			oscillator.stop(now + partial.end + 0.05);
			const voice = { oscillator, gain };
			this.#voices.add(voice);
			oscillator.addEventListener('ended', () => {
				this.#voices.delete(voice);
				gain.disconnect();
			});
		}
	}
}

let synth: Synth | null = null;

/**
 * Get the shared {@link Synth}, constructing the `AudioContext` on first call. Call it
 * synchronously inside a user gesture so the context is allowed to start. Returns `null` outside
 * the browser or when Web Audio is unavailable.
 */
export function getSynth(): Synth | null {
	if (synth) return synth;
	if (typeof window === 'undefined') return null;
	const AudioContextClass =
		window.AudioContext ??
		(window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
	if (!AudioContextClass) return null;
	synth = new Synth(new AudioContextClass());
	return synth;
}

/** Forget the shared synth. Used by tests. */
export function resetSynth(): void {
	synth = null;
}
