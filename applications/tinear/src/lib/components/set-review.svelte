<script lang="ts">
	import Button from '@lostgradient/cinder/button';
	import MixUpList, { type MixUpRow } from './mix-up-list.svelte';

	interface Props {
		rows: readonly MixUpRow[];
		verb?: string;
		practiceLabel: string;
		onpractice: () => void;
		onagain: () => void;
	}
	let { rows, verb, practiceLabel, onpractice, onagain }: Props = $props();
	const focusOnArrival = (node: HTMLElement) => node.focus({ preventScroll: true });
</script>

<div class="review">
	{#if rows.length}
		<div>
			<h2>What you mixed up</h2>
			<MixUpList {rows} {verb} />
		</div>
	{/if}
	<div class="actions">
		{#if rows.length}
			<Button variant="primary" size="lg" onclick={onpractice} {@attach focusOnArrival}>
				{practiceLabel}
			</Button>
			<Button variant="secondary" size="lg" onclick={onagain}>New set</Button>
		{:else}
			<Button variant="primary" size="lg" onclick={onagain} {@attach focusOnArrival}>
				New set
			</Button>
		{/if}
	</div>
</div>

<style>
	.review {
		min-height: 300px;
		padding: 20px 17px 6px;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 13px;
	}
	h2 {
		margin: 0 0 6px;
		font: 600 1.0625rem/1.412 var(--sans);
	}
	/* However long the list, what to do next stays in view. */
	.actions {
		position: sticky;
		bottom: 0;
		z-index: 1;
		padding-block: 7px;
		background: var(--face);
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	@media (max-width: 860px) {
		.review {
			min-height: 224px;
			padding-inline: 9px;
		}
	}
</style>
