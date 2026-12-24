import type { PageMetadata } from '@lostgradient/velveteen/universal';

import { readDrillAddress } from '../../lib/learning/drills/drill-address.ts';
import { SHARING_IMAGES } from '../../lib/sharing-images.ts';

export const metadata = {
	title: 'Chord training: name chords by ear',
	description:
		'Free chord ear training. Hear a chord and name it. When you miss, play the two chords note by note to find what changed.',
	image: SHARING_IMAGES.chordTraining
} satisfies PageMetadata;

export const load = ({ url }: { url: URL }) => readDrillAddress(url);
