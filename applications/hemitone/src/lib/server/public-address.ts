const PUBLIC_HOST = 'hemitone.app';

/**
 * Send `http://` and `www.` requests to the one public address, so search engines and saved answers
 * are not split between copies of the site. Other hosts, such as a local preview, are left alone.
 */
export function redirectToPublicAddress(request: Request): Response | null {
	const url = new URL(request.url);
	const isPublic = url.hostname === PUBLIC_HOST;
	if (!isPublic && url.hostname !== `www.${PUBLIC_HOST}`) return null;
	if (isPublic && url.protocol === 'https:') return null;
	return new Response(null, {
		status: 308,
		headers: { location: `https://${PUBLIC_HOST}${url.pathname}${url.search}` }
	});
}
