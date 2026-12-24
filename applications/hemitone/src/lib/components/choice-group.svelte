<script lang="ts" generics="Value extends string | number">
	import SegmentedControl, { Segment } from '@lostgradient/cinder/segmented-control';

	interface Props {
		id: string;
		label: string;
		options: readonly { value: Value; label: string }[];
		value: Value;
		onchange: (value: Value) => void;
		/** Takes a whole row where settings go two to a row. */
		wide?: boolean;
	}
	let { id, label, options, value, onchange, wide = false }: Props = $props();
</script>

<div class={{ 'whole-row': wide }}>
	<SegmentedControl
		{id}
		{label}
		detached
		fullWidth
		value={String(value)}
		onValueChange={(next) => {
			const option = options.find((entry) => String(entry.value) === next);
			if (option) onchange(option.value);
		}}
	>
		{#each options as option (option.value)}
			<Segment value={String(option.value)}>{option.label}</Segment>
		{/each}
	</SegmentedControl>
</div>

<style>
	/* The control reaches past its own edges to fit its focus ring. Keep that inside, so its label
	   lines up with the labels beside it. */
	div {
		display: flow-root;
	}
</style>
