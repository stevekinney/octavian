import { getSynth, type Sound } from './audio.ts';

/** Plays sounds for one page and holds the message to show when the browser cannot. */
export class SoundPlayer {
	message = $state('');
	#generation = 0;
	#played = false;

	play(sound: Sound): void {
		const generation = ++this.#generation;
		const synth = getSynth();
		if (!synth) {
			this.message = 'Sound is unavailable in this browser.';
			return;
		}
		this.#played = true;
		try {
			const resumed = synth.resume();
			synth.play(sound);
			this.message = '';
			resumed.catch(() => {
				if (generation === this.#generation) this.message = 'Sound could not start. Try again.';
			});
		} catch {
			this.message = 'Sound could not start. Try again.';
		}
	}

	stop(): void {
		this.#generation += 1;
		// Nothing to stop before the first sound, and asking would create an audio context early.
		if (this.#played) getSynth()?.stop();
	}
}
