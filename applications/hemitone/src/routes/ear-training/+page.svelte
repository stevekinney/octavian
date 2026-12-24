<script lang="ts">
	import EarTraining from '../../lib/components/ear-training.svelte';
	import type { load } from './+page.ts';

	let { data }: { data: ReturnType<typeof load> } = $props();
</script>

{#key `${data.seed}/${data.focus.join()}`}
	<EarTraining seed={data.seed} focus={data.focus} />
{/key}
