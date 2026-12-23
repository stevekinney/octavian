export const load = ({ url }: { url: URL }) => {
	const seed = url.searchParams.get('seed');
	return {
		seed: seed && seed.length > 0 ? seed : null
	};
};
