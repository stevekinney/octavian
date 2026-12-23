/** Naming chords, and saying what is different between the one asked and the one answered. */

import type { Note } from 'octavian';
import {
	CHORD_CATALOG,
	diatonicChords,
	fixedChordOptions,
	makeFixedQuestion,
	type CanonicalChordSuffix,
	type ChordInversion,
	type ChordMode,
	type ChordQuestion,
	type ChordType
} from './chord-training.ts';
import type { ChordQuality } from 'octavian';
import { keyById, keyName } from './music.ts';
import { countOf } from './practice-scope.ts';

export type ChordSettings = {
	mode: ChordMode;
	root: number;
	keyId: string;
	octave: number;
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

/** "C minor triad", for a caption under its symbol. */
export function chordFullName(question: ChordQuestion): string {
	const suffix = question.chord.suffix;
	const kind = chordKind(suffix).toLowerCase();
	const inversion = question.inversion ? `, ${INVERSIONS[question.inversion]} inversion` : '';
	return `${pitchName(question.chord.root)} ${kind}${TRIADS.has(suffix) ? ' triad' : ''}${inversion}`;
}
const INVERSIONS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'];

export function chordMidi(question: ChordQuestion): number[] {
	return question.chord.notes.map((note) => Number(note.midi));
}

function pitchName(note: Note): string {
	return printedName(note.toString().replace(/-?\d+$/, ''));
}

/** A chord from the identifier an answer is saved under: "minor", or "2:minor" for one in a key. */
function chordFromId(id: string, settings: ChordSettings): ChordQuestion | null {
	const [suffix, root] = id.split(':').toReversed();
	const definition = CHORD_CATALOG.find((chord) => chord.id === suffix);
	const pitchClass = root === undefined ? settings.root : Number(root);
	if (!definition || !Number.isInteger(pitchClass) || pitchClass < 0 || pitchClass > 11)
		return null;
	const question = makeFixedQuestion(
		pitchClass,
		definition.id,
		settings.octave,
		settings.inversion
	);
	return { ...question, answer: id };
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

/** Every chord a question can be, which are also its answers. */
export function chordOptions(
	settings: ChordSettings,
	only: readonly string[] | null
): ChordQuestion[] {
	if (only)
		return only
			.map((id) => chordFromId(id, settings))
			.filter((question): question is ChordQuestion => question !== null);
	if (settings.mode === 'diatonic')
		return [
			...diatonicChords(settings.keyId, settings.octave, settings.sevenths, settings.inversion)
		];
	return fixedChordOptions(settings.qualities, settings.types).map((definition) =>
		makeFixedQuestion(
			settings.root,
			definition.id as CanonicalChordSuffix,
			settings.octave,
			settings.inversion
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
	const scope = mixed
		? 'Chords you mixed up'
		: settings.mode === 'diatonic'
			? `Chords in ${keyName(keyById(settings.keyId))}`
			: `Root ${printedName(rootOf(settings))}`;
	const inversion = settings.inversion ? `, ${INVERSIONS[settings.inversion]} inversion` : '';
	return `${scope}, octave ${settings.octave}${inversion}, ${countOf(options.length, unit)}`;
}
function rootOf(settings: ChordSettings): string {
	return pitchName(makeFixedQuestion(settings.root, 'major', settings.octave, 0).chord.root);
}

/** Two names can be one sound, such as 7♯5 and an augmented seventh. Hearing it is what counts. */
export function soundsTheSame(first: ChordQuestion, second: ChordQuestion): boolean {
	return first.answer === second.answer || chordMidi(first).join() === chordMidi(second).join();
}

export type ComparedNote = { readonly name: string; readonly midi: number };
export type ComparedColumn = {
	readonly chord: ComparedNote | null;
	readonly guess: ComparedNote | null;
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
	const listen = 'Play the notes one at a time.';

	if (sameRoot && asked.length === answered.length) {
		const columns = asked.map((note, index) => {
			const other = answered[index]!;
			const distance = Math.abs(other.midi - note.midi);
			return {
				chord: note,
				guess: other,
				caption: distance ? `${countOf(distance, 'semitone')} apart` : `the ${note.degree}`,
				differs: distance > 0
			};
		});
		const different = asked.filter((_, index) => columns[index]!.differs);
		const names = listOf(different.map((note) => `the ${note.degree}`));
		const sentence =
			different.length === 1
				? `Only ${names} is different.`
				: `${names[0]!.toUpperCase()}${names.slice(1)} are different.`;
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
				caption: `the ${degree}`,
				differs: mine?.midi !== other?.midi
			};
		});
		return {
			columns,
			sentence: `The chord has ${asked.length} notes and your guess has ${answered.length}. ${listen}`
		};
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
