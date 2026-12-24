import type { PageMetadata } from '@lostgradient/velveteen/universal';

import { drillFrom } from '../../lib/progress.ts';

export const metadata = {
	title: 'Progress',
	description: 'See which notes, chords and keys need the most work, and practice only those.',
	// It shows only what this browser has saved, so a search result would lead to an empty page.
	noindex: true
} satisfies PageMetadata;

export const load = ({ url }: { url: URL }) => ({ drill: drillFrom(url) });
