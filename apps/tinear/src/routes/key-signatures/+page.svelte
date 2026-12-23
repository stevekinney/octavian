<script lang="ts">
	import KeySignatures from '../../lib/components/key-signatures.svelte';
	import PageMetadata from '../../lib/components/page-metadata.svelte';
	import type { load } from './+page.ts';

	let { data }: { data: ReturnType<typeof load> } = $props();
</script>

<PageMetadata
	title="Key signatures"
	description="Fifteen flash cards, one for each major key, with the shortcut for reading each signature."
	card="key-signatures"
/>

{#key `${data.seed}/${data.focus.join()}`}
	<KeySignatures seed={data.seed} focus={data.focus} />
{/key}
