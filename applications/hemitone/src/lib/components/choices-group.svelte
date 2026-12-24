<script lang="ts" generics="Value extends string | number">
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import ChosenTick from './chosen-tick.svelte';
	import SegmentedControl, { Segment } from '@lostgradient/cinder/segmented-control';

	interface Props {
		id: string;
		label: string;
		options: readonly { value: Value; label: string }[];
		values: readonly Value[];
		onchange: (values: Value[]) => void;
		/** Set for longer names, which then go in even rows instead of one. */
		columns?: number;
	}
	let { id, label, options, values, onchange, columns = options.length }: Props = $props();
	const pressed = $derived(new SvelteSet(values.map(String)));

	// With several choices the control changes the set it was given and reports nothing, so watch the
	// set. Read back from the options, so the choices stay in the order they are shown.
	$effect(() => {
		const next = options
			.map((option) => option.value)
			.filter((value) => pressed.has(String(value)));
		untrack(() => {
			if (next.length !== values.length || next.some((value) => !values.includes(value)))
				onchange(next);
		});
	});
</script>

<!-- Several of a short list, such as octaves. The tick says that more than one can be on. -->
<div
	class={[
		'choices-group',
		{
			'rows whole-row': columns < options.length,
			words: columns === options.length && options.some((option) => option.label.length > 3)
		}
	]}
	style:--columns={columns}
>
	<SegmentedControl {id} {label} detached fullWidth selectionMode="multiple" value={pressed}>
		{#each options as option (option.value)}
			<Segment value={String(option.value)}>
				{option.label}
				{#if pressed.has(String(option.value))}<ChosenTick />{/if}
			</Segment>
		{/each}
	</SegmentedControl>
</div>

<style>
	div {
		display: flow-root;
	}
	div :global(.cinder-segmented-control[data-cinder-detached]) {
		display: grid;
		grid-template-columns: repeat(var(--columns), minmax(max-content, 1fr));
	}
	div :global(.cinder-segmented-control-option) {
		position: relative;
	}
	/* One of several looks lighter than the one choice of a kind, and carries a tick. */
	div
		:global(
			.cinder-segmented-control[data-cinder-detached]
				.cinder-segmented-control-option[data-cinder-pressed]
		) {
		background: var(--chosen);
		color: var(--ink);
		box-shadow: inset 0 0 0 1px var(--ink);
	}
	/* Words of different lengths share the row by what they need. */
	.words :global(.cinder-segmented-control[data-cinder-detached]) {
		grid-template-columns: repeat(var(--columns), auto);
	}
	.words :global(.cinder-segmented-control-option) {
		padding-inline: 13px !important;
	}
	/* Room between the words and their ticks on the narrowest phones. */
	@media (max-width: 350px) {
		.words {
			--tick: 8px;
			--tick-inset: 4px;
		}
		.words :global(.cinder-segmented-control-option) {
			font-size: 0.875rem;
		}
	}
	/* Sideways on a phone there is room for four to a row. */
	@media (max-height: 560px) and (orientation: landscape) {
		.rows {
			--columns: 4 !important;
		}
	}
</style>
