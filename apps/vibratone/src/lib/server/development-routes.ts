import { redirect } from '@lostgradient/velveteen/server';

import type { Environment } from '../../../worker.ts';

/**
 * Sends a request for a development-only page to ear training unless the Worker's environment
 * enables those pages, as the development `wrangler.jsonc` does.
 */
export function requireDevelopmentRoutes(platform: Environment | undefined): void {
	if (platform?.VIBRATONE_DEVELOPMENT_ROUTES !== 'true') {
		redirect(307, '/ear-training');
	}
}
