import { requireDevelopmentRoutes } from '../../lib/server/development-routes.ts';
import type { Environment } from '../../../worker.ts';

export const load = ({ platform }: { platform?: Environment }) => {
	requireDevelopmentRoutes(platform);
};
