<script lang="ts" generics="Value extends string | number">
	import SegmentedControl, { Segment } from '@lostgradient/cinder/segmented-control';

	interface Props {
		id: string;
		label: string;
		options: readonly { value: Value; label: string }[];
		value: Value;
		onchange: (value: Value) => void;
	}
	let { id, label, options, value, onchange }: Props = $props();
</script>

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
