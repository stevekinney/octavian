<script lang="ts" generics="Value extends string | number">
	import { SvelteSet } from 'svelte/reactivity';
	import SegmentedControl, { Segment } from '@lostgradient/cinder/segmented-control';

	interface Props {
		id: string;
		label: string;
		options: readonly { value: Value; label: string }[];
		values: readonly Value[];
		onchange: (values: Value[]) => void;
	}
	let { id, label, options, values, onchange }: Props = $props();
	const pressed = $derived(new SvelteSet(values.map(String)));
</script>

<!-- Several of a short list, such as octaves. -->
<SegmentedControl
	{id}
	{label}
	detached
	fullWidth
	selectionMode="multiple"
	value={pressed}
	onValueChange={(value) => {
		// Read back from the options, so the choices stay in the order they are shown.
		onchange(
			options
				.map((option) => option.value)
				.filter((option) => values.includes(option) !== (String(option) === value))
		);
	}}
>
	{#each options as option (option.value)}
		<Segment value={String(option.value)}>{option.label}</Segment>
	{/each}
</SegmentedControl>
