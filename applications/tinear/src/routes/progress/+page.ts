import { drillFrom } from '../../lib/progress.ts';

export const load = ({ url }: { url: URL }) => ({ drill: drillFrom(url) });
