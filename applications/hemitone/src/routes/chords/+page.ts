import type { PageMetadata } from '@lostgradient/velveteen/universal';

import { SHARING_IMAGES } from '../../lib/sharing-images.ts';

export const metadata = {
	title: 'Guitar chord finder for any tuning',
	description:
		'Free guitar chord finder. Type a chord to see ways to play it in any tuning, or tap a shape on the neck to learn its name.',
	image: SHARING_IMAGES.chordFinder
} satisfies PageMetadata;
