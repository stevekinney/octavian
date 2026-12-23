<script lang="ts">
	import PageMetadata from '../../lib/components/page-metadata.svelte';
	import PracticeProgress from '../../lib/components/practice-progress.svelte';
	import type { load } from './+page.ts';

	let { data }: { data: ReturnType<typeof load> } = $props();
</script>

<PageMetadata
	title="Progress"
	description="See which notes, chords and keys need the most work, and practice only those."
	card="hemitone"
/>
<PracticeProgress drill={data.drill} />
