<script lang="ts">
	import EarTraining from '../../lib/components/ear-training.svelte';
	import PageMetadata from '../../lib/components/page-metadata.svelte';
	import type { load } from './+page.ts';

	let { data }: { data: ReturnType<typeof load> } = $props();
</script>

<PageMetadata
	title="Ear training"
	description="Hear a note and name it on the keyboard. When you miss, play both notes and compare."
	card="ear-training"
/>

{#key `${data.seed}/${data.focus.join()}`}
	<EarTraining seed={data.seed} focus={data.focus} />
{/key}
