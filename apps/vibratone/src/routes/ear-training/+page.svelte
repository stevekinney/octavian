<script lang="ts">
	import PracticeSession from '../../lib/components/practice-session.svelte';
	import type { load } from './+page.ts';

	let { data }: { data: ReturnType<typeof load> } = $props();
</script>

{#key data.seed}
	<PracticeSession seed={data.seed} />
{/key}
