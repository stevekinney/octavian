import { Chord, Note, createMidiKey, guitarFingeringsFor, type GuitarBarre } from 'octavian';

/** Serializable search constraints; tuning order is low string to high string. */
export type VoicingSearch = {
	chord: string;
	tuning: readonly number[];
	minFret: number;
	maxFret: number;
	maxFretSpan: number;
	availableFingers: number;
	allowBarres: boolean;
	allowOpen: boolean;
	allowMuted: boolean;
	omissions: 'practical' | 'none';
	bassPitchClass: number | null;
};
export type ChordShape = {
	frets: readonly (number | null)[];
	fingers: readonly (number | null)[];
	barres: readonly GuitarBarre[];
	bass: string;
	midi: readonly number[];
	omittedIntervals: readonly string[];
};
export type VoicingRequest = { type: 'start'; search: VoicingSearch } | { type: 'more' };
export type VoicingResponse = { shapes: ChordShape[]; done: boolean; error?: string };

/** Whether a muted string sits between two that sound. */
function skipsString(frets: readonly (number | null)[]): boolean {
	const first = frets.findIndex((fret) => fret !== null);
	const last = frets.findLastIndex((fret) => fret !== null);
	return frets.slice(first, last).includes(null);
}

/** Four strings or more, and no open string ringing against a hand far up the neck. */
function isUsual(frets: readonly (number | null)[]): boolean {
	const sounding = frets.filter((fret): fret is number => fret !== null);
	return sounding.length >= 4 && (!sounding.includes(0) || Math.max(...sounding) <= 4);
}

/** Where a shape sits: the string its lowest note is on, and the lowest fret it holds down. */
function placeOf(frets: readonly (number | null)[]): string {
	const held = frets.filter((fret): fret is number => fret !== null && fret > 0);
	return `${frets.findIndex((fret) => fret !== null)}:${Math.min(...held)}`;
}

/**
 * Enumerate every matching shape; filtering never imposes a result cap. The chord as people first
 * learn it has its root in the bass and no gap among the strings it sounds, so one of those from
 * each place on the neck comes first, then the rest of them. Shapes that skip a string follow, then
 * the inversions.
 */
export function* findVoicings(search: VoicingSearch): Generator<ChordShape> {
	if (
		search.tuning.length < 2 ||
		search.tuning.length > 8 ||
		search.tuning.some((midi) => !Number.isInteger(midi) || midi < 0 || midi > 103)
	) {
		throw new Error('Choose a tuning with 2–8 strings and open pitches from MIDI 0–103.');
	}
	if (
		!Number.isInteger(search.minFret) ||
		!Number.isInteger(search.maxFret) ||
		search.minFret < 0 ||
		search.maxFret > 24 ||
		search.minFret > search.maxFret
	) {
		throw new Error('Choose a fret range from 0–24 with the first fret no higher than the last.');
	}
	const chord = Chord.parse(search.chord);
	const shapes = guitarFingeringsFor(chord, {
		tuning: { strings: search.tuning.map((midi) => Note.fromMidi(createMidiKey(midi))) },
		minFret: search.minFret,
		maxFret: search.maxFret,
		maxFretSpan: search.maxFretSpan,
		availableFingers: search.availableFingers,
		allowBarres: search.allowBarres,
		omissions: search.omissions
	});
	const places = new Set<string>();
	const alike: ChordShape[] = [];
	const gapped: ChordShape[] = [];
	const inversions: ChordShape[] = [];
	for (const shape of shapes) {
		if (!search.allowOpen && shape.frets.includes(0)) continue;
		if (!search.allowMuted && shape.frets.includes(null)) continue;
		if (search.bassPitchClass !== null && shape.bass.chromaticIndex !== search.bassPitchClass)
			continue;
		const found: ChordShape = {
			frets: shape.frets,
			fingers: shape.fingers,
			barres: shape.barres,
			bass: shape.bass.toString(),
			midi: shape.notes.map((note) => Number(note.midi)),
			omittedIntervals: shape.omittedIntervals
		};
		if (shape.bass.chromaticIndex !== chord.root.chromaticIndex) inversions.push(found);
		else if (skipsString(shape.frets)) gapped.push(found);
		else if (isUsual(shape.frets) && !places.has(placeOf(shape.frets))) {
			places.add(placeOf(shape.frets));
			yield found;
		} else alike.push(found);
	}
	yield* alike;
	yield* gapped;
	yield* inversions;
}
