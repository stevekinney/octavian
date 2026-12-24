import type { PageMetadata } from '@lostgradient/velveteen/universal';

import { SHARING_IMAGES } from '../../lib/sharing-images.ts';

export const metadata = {
	title: 'Chord finder',
	description:
		'Type a chord to see every way to play it, or tap a shape on the neck to learn its name.',
	image: SHARING_IMAGES.chordFinder
} satisfies PageMetadata;
