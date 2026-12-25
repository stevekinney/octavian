import type { PageMetadata } from '@lostgradient/velveteen/universal';

import { exerciseFrom } from '../../lib/fretboard-training.ts';
import { readDrillAddress } from '../../lib/learning/drills/drill-address.ts';
import { SHARING_IMAGES } from '../../lib/sharing-images.ts';

export const metadata = {
	title: 'Guitar fretboard note trainer',
	description:
		'Learn the notes on a guitar or bass neck for free. Name a marked note or find one yourself, in any tuning and on any stretch of frets.',
	image: SHARING_IMAGES.fretboard
} satisfies PageMetadata;

export const load = ({ url }: { url: URL }) => ({
	...readDrillAddress(url),
	exercise: exerciseFrom(url)
});
