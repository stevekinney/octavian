<script lang="ts">
	import Select from '@lostgradient/cinder/select';
	import { TUNINGS, sameTuning } from '../fretboard.ts';
	import type { SavedTunings } from '../saved-tunings.svelte.ts';

	/** The common tunings, then the saved ones. */
	interface Props {
		id: string;
		tuning: readonly number[];
		saved: SavedTunings;
		onchange: (tuning: readonly number[]) => void;
	}
	let { id, tuning, saved, onchange }: Props = $props();

	const preset = $derived(TUNINGS.find((entry) => sameTuning(entry.notes, tuning)));
	const kept = $derived(preset ? undefined : saved.matching(tuning));
	const options = $derived([
		...TUNINGS.map((entry) => ({ value: entry.id, label: entry.label })),
		...saved.items.map((entry) => ({ value: entry.id, label: entry.name })),
		...(preset || kept ? [] : [{ value: 'custom', label: 'Custom' }])
	]);

	function choose(value: string) {
		const own = saved.items.find((entry) => entry.id === value);
		const notes = own?.notes ?? TUNINGS.find((entry) => entry.id === value)?.notes;
		if (!notes) return;
		saved.base = own?.id;
		saved.message = '';
		onchange([...notes]);
	}
</script>

<Select
	{id}
	label="Tuning"
	{options}
	value={preset?.id ?? kept?.id ?? 'custom'}
	onchange={(event) => choose(event.currentTarget.value)}
/>
