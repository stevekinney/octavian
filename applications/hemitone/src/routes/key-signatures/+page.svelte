<script lang="ts">
	import KeySignatures from '../../lib/components/key-signatures.svelte';
	import type { load } from './+page.ts';

	let { data }: { data: ReturnType<typeof load> } = $props();
</script>

{#key `${data.seed}/${data.focus.join()}`}
	<KeySignatures seed={data.seed} focus={data.focus} />
{/key}
