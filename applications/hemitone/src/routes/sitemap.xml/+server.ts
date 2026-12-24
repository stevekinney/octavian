import { sitemap } from '@lostgradient/velveteen/server';

// `/` only redirects to ear training.
export const GET = sitemap({ exclude: ['/'] });
