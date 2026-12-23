<script lang="ts">
	import ChordTraining from '../../lib/components/chord-training.svelte';
	import PageMetadata from '../../lib/components/page-metadata.svelte';
	import type { load } from './+page.ts';

	let { data }: { data: ReturnType<typeof load> } = $props();
</script>

<PageMetadata
	title="Chord training"
	description="Hear a chord and name it. When you miss, play the two chords note by note to find what changed."
	card="chord-training"
/>

{#key `${data.seed}/${data.focus.join()}`}
	<ChordTraining seed={data.seed} focus={data.focus} />
{/key}
