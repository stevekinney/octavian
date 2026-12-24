/** The words and rules around the chord finder: reading names, describing shapes, naming filters. */

import { Chord, type GuitarBarre, type IdentifiedChord } from 'octavian';
import type { ChordShape, VoicingSearch } from './chord-voicings.ts';
import { printedName } from './chord-comparison.ts';
import { tuningSpelling } from './fretboard.ts';
import { midiLabel, pitchClassName, spokenName } from './music.ts';

/** What is on the neck. Fingers and barres are only known for a shape the search produced. */
export type NeckShape = {
	readonly frets: readonly (number | null)[];
	readonly fingers: readonly (number | null)[];
	readonly barres: readonly GuitarBarre[];
};

export type ShapeFilters = Omit<VoicingSearch, 'chord' | 'tuning'>;
export const DEFAULT_FILTERS: ShapeFilters = {
	minFret: 0,
	maxFret: 22,
	maxFretSpan: 3,
	availableFingers: 4,
	allowBarres: true,
	allowOpen: true,
	allowMuted: true,
	omissions: 'none',
	bassPitchClass: null
};

/** Frets drawn at once on the neck being edited. */
export const NECK_WINDOW = 5;

function tryParse(name: string): Chord | null {
	try {
		return Chord.parse(name);
	} catch {
		return null;
	}
}

/**
 * Read a chord name the way people type one: printed accidentals, a small root, "min" or "M7".
 * The name that comes back is the usual spelling, whichever one was typed.
 */
export function readChordName(text: string): { name: string; chord: Chord } | null {
	const plain = text
		.trim()
		.replaceAll('♯', '#')
		.replaceAll('♭', 'b')
		.replace(/^[a-g]/, (letter) => letter.toUpperCase());
	const usual = plain
		.replace(/^([A-G][#b]?)(?:min|-)/, '$1m')
		.replace(/^([A-G][#b]?)(?:M|Maj)(?=\d|$|\/)/, '$1maj');
	for (const name of [plain, usual]) {
		const chord = tryParse(name);
		if (chord) return { name: chord.name, chord };
	}
	return null;
}

/**
 * Names for the same notes from another root. Ones that need a double sharp or flat,
 * or a root nobody uses such as B♯, help nobody, and other spellings of the name already shown ("CM7" for "Cmaj7") say nothing new.
 */
export function otherNames(matches: readonly IdentifiedChord[], root: string): string[] {
	return matches
		.filter((match) => match.root !== root && !/##|bb|^(?:B#|E#|Cb|Fb)/.test(match.name))
		.slice(0, 3)
		.map((match) => printedName(match.name));
}

/** Whether every note on the neck belongs to the chord. */
export function belongsTo(notes: readonly number[], chord: Chord): boolean {
	const members = new Set<number>(chord.notes.map((note) => note.chromaticIndex));
	return notes.every((note) => members.has(note % 12));
}

/** The first fret to draw: the nut when the shape reaches it, otherwise where the shape starts. */
export function firstVisibleFret(frets: readonly (number | null)[], visible: number): number {
	const stopped = frets.filter((fret): fret is number => fret !== null && fret > 0);
	if (stopped.length === 0 || Math.max(...stopped) <= visible) return 1;
	return Math.min(...stopped);
}

export function shapeNotes(frets: readonly (number | null)[], tuning: readonly number[]): number[] {
	return frets.flatMap((fret, index) => (fret === null ? [] : [tuning[index]! + fret]));
}

/** "E2 muted, A2 fret 3, D3 open", low string first. */
export function describeShape(
	frets: readonly (number | null)[],
	tuning: readonly number[]
): string {
	const spelling = tuningSpelling(tuning);
	return frets
		.map((fret, index) => {
			const name = spokenName(midiLabel(tuning[index]!, spelling));
			return `${name} ${fret === null ? 'muted' : fret === 0 ? 'open' : `fret ${fret}`}`;
		})
		.join(', ');
}

export function sameFrets(
	first: readonly (number | null)[],
	second: readonly (number | null)[]
): boolean {
	return first.length === second.length && first.every((fret, index) => fret === second[index]);
}

/** Change one string and drop any barre the change breaks. */
export function changeFret(shape: NeckShape, index: number, fret: number | null): NeckShape {
	return {
		frets: shape.frets.map((value, string) => (string === index ? fret : value)),
		fingers: [],
		barres: shape.barres.filter(
			(barre) =>
				index < barre.fromString ||
				index > barre.toString ||
				(fret !== null &&
					(index === barre.fromString || index === barre.toString
						? fret === barre.fret
						: fret >= barre.fret))
		)
	};
}

/** Lay a finger across several strings. Strings already stopped higher up keep their fret. */
export function addBarre(shape: NeckShape, barre: GuitarBarre): NeckShape {
	const { fromString, toString, fret } = barre;
	return {
		frets: shape.frets.map((value, index) =>
			index === fromString || index === toString
				? fret
				: index > fromString && index < toString
					? Math.max(value ?? 0, fret)
					: value
		),
		fingers: [],
		barres: [...shape.barres.filter((existing) => existing.fret !== fret), barre]
	};
}

export function shapeOnNeck({ frets, fingers, barres }: ChordShape): NeckShape {
	return { frets, fingers, barres };
}

/** Each filter's current value, in words. */
export function filterLabels(filters: ShapeFilters, chord: Chord | null) {
	const bass = chord?.notes.find((note) => note.chromaticIndex === filters.bassPitchClass);
	const refused = [
		filters.allowBarres ? '' : 'barres',
		filters.allowOpen ? '' : 'open strings',
		filters.allowMuted ? '' : 'muted strings'
	].filter(Boolean);
	return {
		bass:
			filters.bassPitchClass === null
				? 'Any bass note'
				: `${bass ? printedName(bass.note) : pitchClassName(filters.bassPitchClass, 'both')} in the bass`,
		frets:
			filters.minFret === filters.maxFret
				? `Fret ${filters.minFret}`
				: `Frets ${filters.minFret} to ${filters.maxFret}`,
		span: `Span of ${filters.maxFretSpan}`,
		fingers: filters.availableFingers === 1 ? '1 finger' : `${filters.availableFingers} fingers`,
		shape: refused.length ? `No ${refused.join(' or ')}` : 'Any shape',
		tones: filters.omissions === 'none' ? 'All chord tones' : 'Some tones left out'
	};
}

/** Only the filters that were changed: "E in the bass, span of 4". Empty when none were. */
export function filterSummary(filters: ShapeFilters, chord: Chord | null): string {
	const usual = filterLabels(DEFAULT_FILTERS, chord);
	const changed = Object.entries(filterLabels(filters, chord))
		.filter(([name, label]) => usual[name as keyof typeof usual] !== label)
		.map(([, label]) => label);
	return changed
		.map((label, index) => (index === 0 ? label : label[0]!.toLowerCase() + label.slice(1)))
		.join(', ');
}
