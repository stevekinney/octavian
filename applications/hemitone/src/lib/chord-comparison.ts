/** Naming chords, and saying what is different between the one asked and the one answered. */

import type { Note } from 'octavian';
import {
	CHORD_CATALOG,
	CHORD_ROOTS,
	diatonicChords,
	fixedChordOptions,
	makeFixedQuestion,
	type ChordInversion,
	type ChordMode,
	type ChordQuestion,
	type ChordType
} from './chord-training.ts';
import type { ChordQuality } from 'octavian';
import { keyById, keyName } from './music.ts';
import { countOf, octavesLabel } from './practice-scope.ts';

export type ChordSettings = {
	mode: ChordMode;
	roots: readonly number[];
	keyId: string;
	octaves: readonly number[];
	inversion: ChordInversion;
	sevenths: boolean;
	types: ChordType[];
	qualities: ChordQuality[];
	setLength: number;
};

const TRIADS: ReadonlySet<string> = new Set(['major', 'minor', 'diminished', 'augmented']);

/** Printed accidentals in a chord or note name: "C#m7b5" → "C♯m7♭5". */
export function printedName(name: string): string {
	return name.replaceAll('#', '♯').replaceAll('b', '♭');
}

/** "minorSeventh" → "Minor seventh". */
export function chordKind(suffix: string): string {
	const words = suffix.replace(/([A-Z])/g, ' $1').toLowerCase();
	const name = suffix === 'power' ? 'power chord' : words;
	return name[0]!.toUpperCase() + name.slice(1);
}

export function chordSymbol(question: ChordQuestion): string {
	return printedName(question.chord.name.toString());
}

/** "minor triad", for a caption under its symbol, which already names the root. */
export function chordKindName(question: ChordQuestion): string {
	const suffix = question.chord.suffix;
	const inversion = question.inversion ? `, ${INVERSIONS[question.inversion]} inversion` : '';
	return `${chordKind(suffix).toLowerCase()}${TRIADS.has(suffix) ? ' triad' : ''}${inversion}`;
}

/** "C minor triad", where nothing else names the root. */
export function chordFullName(question: ChordQuestion): string {
	return `${pitchName(question.chord.root)} ${chordKindName(question)}`;
}
const INVERSIONS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'];

export function chordMidi(question: ChordQuestion): number[] {
	return question.chord.notes.map((note) => Number(note.midi));
}

function pitchName(note: Note): string {
	return printedName(note.toString().replace(/-?\d+$/, ''));
}

/** Older saved answers can name only the quality, such as "minor". */
function chordFromId(id: string, settings: ChordSettings, octave: number): ChordQuestion | null {
	const [suffix, root] = id.split(':').toReversed();
	const definition = CHORD_CATALOG.find((chord) => chord.id === suffix);
	const pitchClass = root === undefined ? settings.roots[0] : Number(root);
	if (
		!definition ||
		pitchClass === undefined ||
		!Number.isInteger(pitchClass) ||
		pitchClass < 0 ||
		pitchClass > 11
	)
		return null;
	return makeFixedQuestion(pitchClass, definition.id, octave, settings.inversion);
}

/** What a saved chord is called when there is no root to name: "minor" → "Minor". */
export function savedChordName(id: string): string {
	const [suffix, root] = id.split(':').toReversed();
	if (root === undefined) return chordKind(suffix!);
	const pitchClass = Number(root);
	const definition = CHORD_CATALOG.find((chord) => chord.id === suffix);
	if (!definition || !(pitchClass >= 0 && pitchClass < 12)) return id;
	return chordSymbol(makeFixedQuestion(pitchClass, definition.id, 4, 0));
}

/** Every chord a question can be, voiced in the same register as its answers. */
export function chordOptions(
	settings: ChordSettings,
	only: readonly string[] | null,
	octave = settings.octaves[0]
): ChordQuestion[] {
	if (octave === undefined) return [];
	if (only) {
		const questions = new Map<string, ChordQuestion>();
		for (const id of only) {
			const question = chordFromId(id, settings, octave);
			if (question) questions.set(question.answer, question);
		}
		return [...questions.values()];
	}
	if (settings.mode === 'diatonic')
		return [...diatonicChords(settings.keyId, octave, settings.sevenths, settings.inversion)];
	const definitions = fixedChordOptions(settings.qualities, settings.types);
	return settings.roots.flatMap((root) =>
		definitions.map((definition) =>
			makeFixedQuestion(root, definition.id, octave, settings.inversion)
		)
	);
}

/** The words on an answer button. A key's chords need their root; one root's chords do not. */
export function answerLabel(question: ChordQuestion, options: readonly ChordQuestion[]): string {
	const roots = new Set(options.map((option) => option.chord.root.chromaticIndex));
	return roots.size > 1 ? chordSymbol(question) : chordKind(question.chord.suffix);
}

/** "Root C, octave 4, 4 triads" */
export function chordSummary(
	settings: ChordSettings,
	options: readonly ChordQuestion[],
	mixed: boolean
): string {
	const unit = options.every((option) => TRIADS.has(option.chord.suffix)) ? 'triad' : 'chord';
	const roots = settings.roots.map((root) => printedName(CHORD_ROOTS[root]!.name));
	const scope = mixed
		? 'Chords you mixed up'
		: settings.mode === 'diatonic'
			? `Chords in ${keyName(keyById(settings.keyId))}`
			: roots.length === 1
				? `Root ${roots[0]}`
				: roots.length === 2
					? `Roots ${roots[0]} and ${roots[1]}`
					: countOf(roots.length, 'root');
	const inversion = settings.inversion ? `, ${INVERSIONS[settings.inversion]} inversion` : '';
	return `${scope}, ${octavesLabel(settings.octaves)}${inversion}, ${countOf(options.length, unit)}`;
}

/** Two names can be one sound, such as 7♯5 and an augmented seventh. Hearing it is what counts. */
export function soundsTheSame(first: ChordQuestion, second: ChordQuestion): boolean {
	return first.answer === second.answer || chordMidi(first).join() === chordMidi(second).join();
}

export type ComparedNote = { readonly name: string; readonly midi: number };
export type ComparedColumn = {
	readonly chord: ComparedNote | null;
	readonly guess: ComparedNote | null;
	/** Its place in the chord. */
	readonly caption: string;
	readonly differs: boolean;
};

const DEGREES = ['root', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'];
const EXTENDED = ['root', 'ninth', 'third', 'eleventh', 'fifth', 'thirteenth', 'seventh'];

function degreeOf(note: Note, question: ChordQuestion): string {
	const letter = (value: Note) => 'CDEFGAB'.indexOf(value.toString()[0]!);
	const steps = (letter(note) - letter(question.chord.root) + 7) % 7;
	return (question.chord.size > 4 ? EXTENDED : DEGREES)[steps]!;
}

const listOf = (words: readonly string[]) =>
	words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

/** The notes of one chord, each with its place in it. */
export function chordColumns(question: ChordQuestion): ComparedColumn[] {
	return question.chord.notes.map((note) => ({
		chord: { name: pitchName(note), midi: Number(note.midi) },
		guess: null,
		caption: degreeOf(note, question),
		differs: true
	}));
}

/** Line up the notes of two chords and say in a sentence what separates them. */
export function compareChords(
	chord: ChordQuestion,
	guess: ChordQuestion
): { columns: ComparedColumn[]; sentence: string } {
	const notes = (question: ChordQuestion) =>
		question.chord.notes.map((note) => ({
			name: pitchName(note),
			midi: Number(note.midi),
			degree: degreeOf(note, question)
		}));
	const asked = notes(chord);
	const answered = notes(guess);
	const sameRoot = chord.chord.root.chromaticIndex === guess.chord.root.chromaticIndex;
	const listen = 'Press a note to hear it.';

	const theList = (list: typeof asked) => listOf(list.map((note) => `the ${note.degree}`));
	const aList = (list: typeof asked) =>
		listOf(list.map(({ degree }) => `${degree === 'eleventh' ? 'an' : 'a'} ${degree}`));

	if (
		sameRoot &&
		asked.length === answered.length &&
		asked.every((note, index) => note.degree === answered[index]!.degree)
	) {
		const columns = asked.map((note, index) => ({
			chord: note,
			guess: answered[index]!,
			caption: note.degree,
			differs: note.midi !== answered[index]!.midi
		}));
		const different = asked.filter((_, index) => columns[index]!.differs);
		const distances = new Set(
			columns
				.filter((column) => column.differs)
				.map((column) => Math.abs(column.chord.midi - column.guess.midi))
		);
		const names = theList(different);
		const by = distances.size === 1 ? countOf([...distances][0]!, 'semitone') : '';
		const sentence =
			different.length === 1
				? `Only ${names} is different, by ${by}.`
				: `${names[0]!.toUpperCase()}${names.slice(1)} are different${by && `, each by ${by}`}.`;
		return { columns, sentence: `${sentence} ${listen}` };
	}

	if (sameRoot) {
		const all = [...asked, ...answered].toSorted((a, b) => a.midi - b.midi);
		const degrees = [...new Set(all.map((note) => note.degree))];
		const columns = degrees.map((degree) => {
			const mine = asked.find((note) => note.degree === degree) ?? null;
			const other = answered.find((note) => note.degree === degree) ?? null;
			return {
				chord: mine,
				guess: other,
				caption: degree,
				differs: mine?.midi !== other?.midi
			};
		});
		const missing = (list: typeof asked, from: typeof asked) =>
			list.filter((note) => !from.some((other) => other.degree === note.degree));
		const sentence =
			asked.length === answered.length
				? `The answer has ${aList(missing(asked, answered))} where your guess has ${aList(missing(answered, asked))}.`
				: `The answer has ${asked.length} notes and your guess has ${answered.length}.`;
		return { columns, sentence: `${sentence} ${listen}` };
	}

	const pitchClasses = (list: typeof asked) => new Set(list.map((note) => note.midi % 12));
	const [inChord, inGuess] = [pitchClasses(asked), pitchClasses(answered)];
	const shared = [...inChord].filter((note) => inGuess.has(note)).length;
	return {
		columns: Array.from({ length: Math.max(asked.length, answered.length) }, (_, index) => ({
			chord: asked[index] ?? null,
			guess: answered[index] ?? null,
			caption: '',
			differs: false
		})),
		sentence: `The two chords share ${shared ? countOf(shared, 'note') : 'no notes'}. ${listen}`
	};
}
