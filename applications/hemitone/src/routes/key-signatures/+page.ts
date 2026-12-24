import type { PageMetadata } from '@lostgradient/velveteen/universal';

import { readDrillAddress } from '../../lib/learning/drills/drill-address.ts';
import { SHARING_IMAGES } from '../../lib/sharing-images.ts';

export const metadata = {
	title: 'Key signatures',
	description:
		'Fifteen flash cards, one for each major key, with the shortcut for reading each signature.',
	image: SHARING_IMAGES.keySignatures
} satisfies PageMetadata;

export const load = ({ url }: { url: URL }) => readDrillAddress(url);
