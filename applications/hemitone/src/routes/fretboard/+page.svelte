<script lang="ts">
	import FretboardTraining from '../../lib/components/fretboard-training.svelte';
	import PageMetadata from '../../lib/components/page-metadata.svelte';
	import { DEFAULT_FRETBOARD_SETTINGS } from '../../lib/fretboard-training.ts';
	import type { load } from './+page.ts';

	let { data }: { data: ReturnType<typeof load> } = $props();
	let settings = $state.raw(DEFAULT_FRETBOARD_SETTINGS);
</script>

<PageMetadata
	title="Fretboard"
	description="Name a marked note, or find a note on the neck, on any tuning and any stretch of frets."
	card="fretboard"
/>

{#key `${data.exercise}/${data.seed}/${data.focus.join()}`}
	<FretboardTraining exercise={data.exercise} seed={data.seed} focus={data.focus} bind:settings />
{/key}
