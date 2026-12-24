import { describe, expect, it } from 'bun:test';
import {
	MALLET_PARTIALS,
	NOTE_STEP,
	STRING_PARTIALS,
	STRUM_STEP,
	Synth,
	chordGain,
	midiFrequency,
	scheduleSound
} from './audio.ts';
import { createFakeAudioContext } from './audio/__mocks__/fake-audio-context.ts';

describe('scheduleSound', () => {
	it('rings a mallet note at one, four and ten times its frequency', () => {
		const partials = scheduleSound({ instrument: 'mallet', notes: [[69]] });
		expect(partials.map((partial) => partial.frequency)).toEqual([440, 1760, 4400]);
	});

	it('starts compared notes one after another and the notes of a chord together', () => {
		const [first, second] = [0, 1].map(
			(index) =>
				scheduleSound({ instrument: 'mallet', notes: [[60, 64], [67]] })[
					index * MALLET_PARTIALS.length * 2
				]!
		);
		expect(second!.start - first!.start).toBeCloseTo(NOTE_STEP, 6);
		const chord = scheduleSound({ instrument: 'mallet', notes: [[60, 64, 67]] });
		expect(new Set(chord.map((partial) => partial.start)).size).toBe(1);
	});

	it('strums strings with their own voice', () => {
		const partials = scheduleSound({
			instrument: 'string',
			notes: [[40], [45]],
			step: STRUM_STEP
		});
		expect(partials).toHaveLength(STRING_PARTIALS.length * 2);
		expect(partials[0]!.type).toBe('triangle');
	});

	it('never exceeds full scale for a seven-note chord', () => {
		const partials = scheduleSound({
			instrument: 'mallet',
			notes: [[48, 52, 55, 58, 62, 65, 69]]
		});
		expect(partials.reduce((sum, partial) => sum + partial.gain, 0)).toBeLessThan(1.2);
	});
});

describe('chordGain', () => {
	it('is silent for no notes and quieter as notes are added', () => {
		expect(chordGain(0)).toBe(0);
		expect(chordGain(1)).toBe(1);
		expect(chordGain(4)).toBe(0.5);
	});
});

it('tunes to A4 = 440 Hz', () => {
	expect(midiFrequency(69)).toBe(440);
	expect(midiFrequency(57)).toBe(220);
});

it('wakes a context that is suspended or interrupted, and leaves a running one alone', () => {
	const resumed = ['suspended', 'interrupted', 'running'].filter((state) => {
		let calls = 0;
		const resume = () => Promise.resolve(void (calls += 1));
		const context = Object.assign(createFakeAudioContext(), { state, resume });
		void new Synth(context).resume();
		return calls === 1;
	});
	expect(resumed).toEqual(['suspended', 'interrupted']);
});
