<script lang="ts">
	import FretboardTraining from '../../lib/components/fretboard-training.svelte';
	import { DEFAULT_FRETBOARD_SETTINGS } from '../../lib/fretboard-training.ts';
	import type { load } from './+page.ts';

	let { data }: { data: ReturnType<typeof load> } = $props();
	let settings = $state.raw(DEFAULT_FRETBOARD_SETTINGS);
	// Kept with the settings, so changing the exercise mid-way keeps the way back.
	let usualNotes = $state.raw<typeof settings.notes | null>(null);
</script>

{#key `${data.exercise}/${data.seed}/${data.focus.join()}`}
	<FretboardTraining
		exercise={data.exercise}
		seed={data.seed}
		focus={data.focus}
		bind:settings
		bind:usualNotes
	/>
{/key}
