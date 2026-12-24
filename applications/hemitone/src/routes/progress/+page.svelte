<script lang="ts">
	import PracticeProgress from '../../lib/components/practice-progress.svelte';
	import type { load } from './+page.ts';

	let { data }: { data: ReturnType<typeof load> } = $props();
</script>

<PracticeProgress drill={data.drill} />
