import type { PageMetadata } from '@lostgradient/velveteen/universal';

const description =
	'Free music practice in your browser. Name notes and chords by ear, read key signatures, learn the fretboard and look up guitar chords. No account needed.';

export const metadata = {
	title: { absolute: 'Hemitone: free ear training and fretboard practice' },
	description,
	structuredData: ({ canonical, image }) => [
		{ '@type': 'WebSite', name: 'Hemitone', url: canonical },
		{
			'@type': 'WebApplication',
			name: 'Hemitone',
			url: canonical,
			description,
			image,
			applicationCategory: 'EducationalApplication',
			operatingSystem: 'Any',
			offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
		}
	]
} satisfies PageMetadata;
