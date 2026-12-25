import type { PageMetadata } from '@lostgradient/velveteen/universal';

import { readDrillAddress } from '../../lib/learning/drills/drill-address.ts';
import { SHARING_IMAGES } from '../../lib/sharing-images.ts';

export const metadata = {
	title: 'Ear training: name notes by ear',
	description:
		'Free ear training in your browser. Hear a note and name it on the keyboard. When you miss, play both notes and compare them.',
	image: SHARING_IMAGES.earTraining
} satisfies PageMetadata;

export const load = ({ url }: { url: URL }) => readDrillAddress(url);
