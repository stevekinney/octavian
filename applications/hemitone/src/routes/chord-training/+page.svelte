<script lang="ts">
	import ChordTraining from '../../lib/components/chord-training.svelte';
	import type { load } from './+page.ts';

	let { data }: { data: ReturnType<typeof load> } = $props();
</script>

{#key `${data.seed}/${data.focus.join()}`}
	<ChordTraining seed={data.seed} focus={data.focus} />
{/key}
