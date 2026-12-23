<script lang="ts" module>
	/** The drawings in `static/sharing`, each 1200 by 630. */
	export type SharingCard =
		| 'hemitone'
		| 'ear-training'
		| 'chord-training'
		| 'key-signatures'
		| 'fretboard'
		| 'chord-finder';

	const CARD_DESCRIPTIONS: Record<SharingCard, string> = {
		hemitone: 'Hemitone. A dot cut in half, with the coral half one step higher.',
		'ear-training': 'Ear training. A vibraphone with a coral ball on the bar being played.',
		'chord-training': 'Chord training. A vibraphone with three mallets, one of them coral.',
		'key-signatures': 'Key signatures. A treble staff with four sharps and a coral note.',
		fretboard: 'Fretboard. Six strings with one coral dot on a fret.',
		'chord-finder': 'Chord finder. Three chord charts, the first with a coral root.'
	};
</script>

<script lang="ts">
	import { getNavigationState } from '@lostgradient/velveteen/navigation';

	interface Props {
		title: string;
		description: string;
		card?: SharingCard;
	}
	let { title, description, card = 'hemitone' }: Props = $props();
	const navigation = getNavigationState();
	const address = $derived(new URL(navigation.page.payload.url));
	const fullTitle = $derived(`${title}, Hemitone`);
	// Sharing previews need absolute addresses, so they follow whichever host served the page.
	const image = $derived(`${address.origin}/sharing/${card}.png`);
</script>

<svelte:head>
	<title>{fullTitle}</title>
	<meta name="description" content={description} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Hemitone" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={address.origin + address.pathname} />
	<meta property="og:image" content={image} />
	<meta property="og:image:type" content="image/png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content={CARD_DESCRIPTIONS[card]} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={image} />
	<meta name="twitter:image:alt" content={CARD_DESCRIPTIONS[card]} />
</svelte:head>
