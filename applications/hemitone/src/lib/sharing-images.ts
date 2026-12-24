import type { LayoutMetadata } from '@lostgradient/velveteen/universal';

type SharingImage = NonNullable<Exclude<LayoutMetadata, (...values: never[]) => unknown>['image']>;

/** Describe a drawing in `static/sharing`, each 1200 by 630. */
const drawing = (name: string, alt: string): SharingImage => ({
	src: `/sharing/${name}.png`,
	alt,
	width: 1200,
	height: 630
});

/** The pictures link previews show. */
export const SHARING_IMAGES = {
	hemitone: drawing(
		'hemitone',
		'Hemitone. A dot cut in half, with the coral half one step higher.'
	),
	earTraining: drawing(
		'ear-training',
		'Ear training. A vibraphone with a coral ball on the bar being played.'
	),
	chordTraining: drawing(
		'chord-training',
		'Chord training. A vibraphone with three mallets, one of them coral.'
	),
	keySignatures: drawing(
		'key-signatures',
		'Key signatures. A treble staff with four sharps and a coral note.'
	),
	fretboard: drawing('fretboard', 'Fretboard. Six strings with one coral dot on a fret.'),
	chordFinder: drawing(
		'chord-finder',
		'Chord finder. Three chord charts, the first with a coral root.'
	)
};
