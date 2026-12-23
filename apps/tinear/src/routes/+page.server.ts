import { redirect } from '@lostgradient/velveteen/server';

// A server load because Velveteen's `redirect` cannot be bundled into a universal load yet (COR-3161).
export const load = ({ url }: { url: URL }) => {
	redirect(307, `/ear-training${url.search}`);
};
