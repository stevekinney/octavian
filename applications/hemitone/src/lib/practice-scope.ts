/** Wording and choices that more than one drill's settings share. */

/** Questions in a set. Zero never ends by itself. */
export const SET_LENGTHS = [
	{ value: 10, label: '10' },
	{ value: 20, label: '20' },
	{ value: 40, label: '40' },
	{ value: 0, label: 'No limit' }
] as const;
export const DEFAULT_SET_LENGTH = 20;

export const ALL_NOTES: readonly number[] = Array.from({ length: 12 }, (_, note) => note);

/** "1 note", "3 notes". */
export function countOf(count: number, unit: string): string {
	return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

/** "octave 4", "octaves 3 to 5", "octaves 2, 4". */
export function octavesLabel(octaves: readonly number[]): string {
	const sorted = octaves.toSorted((a, b) => a - b);
	const [first] = sorted;
	const last = sorted.at(-1);
	if (first === undefined || last === undefined) return 'no octave';
	if (sorted.length === 1) return `octave ${first}`;
	if (last - first === sorted.length - 1) return `octaves ${first} to ${last}`;
	return `octaves ${sorted.join(', ')}`;
}

/** "3 semitones higher", for a guess against the note it missed. */
export function distanceLabel(from: number, to: number, unit = 'semitone'): string {
	const distance = to - from;
	if (distance === 0) return 'the same pitch';
	return `${countOf(Math.abs(distance), unit)} ${distance > 0 ? 'higher' : 'lower'}`;
}

/** The note a computer key answers with: C to B, with Shift for a sharp. */
export function noteForKey(event: { key: string; shiftKey: boolean }): number | null {
	const naturals: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
	const natural = naturals[event.key.toLowerCase()];
	return natural === undefined ? null : (natural + (event.shiftKey ? 1 : 0)) % 12;
}

/** What to press for a note: "C", or "⇧C" for the sharp above it. */
export function keyForNote(pitchClass: number): string {
	const naturals = ['C', '', 'D', '', 'E', 'F', '', 'G', '', 'A', '', 'B'];
	return naturals[pitchClass] || `⇧${naturals[pitchClass - 1]}`;
}

/** The same key, written the way `aria-keyshortcuts` wants it. */
export function shortcutForNote(pitchClass: number): string {
	return keyForNote(pitchClass).replace('⇧', 'Shift+');
}

/** True when a key press belongs to the page rather than to a field, a dialog, or the browser. */
export function isPageShortcut(event: KeyboardEvent): boolean {
	if (event.metaKey || event.ctrlKey || event.altKey || event.repeat || event.defaultPrevented)
		return false;
	const target = event.target;
	if (!(target instanceof Element)) return true;
	return !target.closest('input, select, textarea, [contenteditable], dialog, [role="dialog"]');
}
