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
		<div class="list">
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
	@media (max-width: 860px), (max-height: 560px) and (orientation: landscape) {
		.review {
			min-height: 224px;
			padding-inline: 9px;
		}
	}
	/* On a phone the card ends where the screen does, and a long list scrolls inside it. */
	@media (max-width: 640px) and (orientation: portrait),
		(max-height: 560px) and (orientation: landscape) {
		.review {
			flex: 0 1 auto;
			min-height: 0;
			padding: 14px var(--score-inset) 6px;
			gap: 0;
		}
		.list {
			flex: 0 1 auto;
			min-height: 0;
			display: flex;
			flex-direction: column;
		}
		.list > :global(ul) {
			min-height: 0;
			overflow-y: auto;
			scroll-snap-type: y proximity;
			scroll-padding-top: 1.25rem;
		}
		.list > :global(ul > li) {
			scroll-snap-align: start;
		}
		.actions {
			flex: none;
			padding-block: 8px 6px;
			gap: 8px;
		}
	}
	/* Both buttons stay on one line on the narrowest phones. */
	@media (max-width: 350px) and (orientation: portrait) {
		.actions :global(.cinder-button) {
			font-size: 0.875rem;
			padding-inline: 8px !important;
		}
	}
	/* Sideways the list has one side to itself, and what to do next goes under the score. */
	@media (max-height: 560px) and (orientation: landscape) {
		.review {
			display: contents;
		}
		.list {
			grid-area: 1 / 2 / span 2;
			padding: 6px var(--score-inset) 0;
		}
		/* "Answer" and "Guess" say what the list is, and the rows get the height. */
		h2 {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		.actions {
			grid-area: 2 / 1;
			padding: 4px 0;
		}
		.actions :global(.cinder-button) {
			font-size: 0.9375rem;
		}
	}
</style>
