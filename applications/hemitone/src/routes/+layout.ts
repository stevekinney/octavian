import type { LayoutMetadata } from '@lostgradient/velveteen/universal';

import { SHARING_IMAGES } from '../lib/sharing-images.ts';

/** What every page tells search engines and link previews, unless it says otherwise. */
export const metadata = {
	origin: 'https://hemitone.app',
	siteName: 'Hemitone',
	title: (page) => `${page}, Hemitone`,
	image: SHARING_IMAGES.hemitone
} satisfies LayoutMetadata;
