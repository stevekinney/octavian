<script lang="ts">
	import Button from '@lostgradient/cinder/button';
	import MixUpList, { type MixUpRow } from './mix-up-list.svelte';

	interface Props {
		rows: readonly MixUpRow[];
		practiceLabel: string;
		onpractice: () => void;
		onagain: () => void;
	}
	let { rows, practiceLabel, onpractice, onagain }: Props = $props();
	/** The score starts at the top of the page, however far down the last question was. */
	const focusOnArrival = (node: HTMLElement) => {
		window.scrollTo({ top: 0, behavior: 'instant' });
		node.focus({ preventScroll: true });
	};
</script>

<div class="review">
	{#if rows.length}
		<div class="list">
			<div class="title">
				<h2>What you mixed up</h2>
				<p>Play {rows.length === 1 ? 'the' : 'any'} pair to compare.</p>
			</div>
			<MixUpList {rows} />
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
		min-height: 0;
		padding: 13px 28px;
		display: flex;
		flex-direction: column;
		gap: 13px;
	}
	.title {
		margin: 0 0 6px;
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 12px;
	}
	h2 {
		margin: 0;
		font: 600 1.0625rem/1.412 var(--sans);
	}
	p {
		margin: 0;
		color: var(--subtle);
		font-size: 0.9375rem;
		line-height: 1.5;
	}
	/* Where the card stops at the end of the screen, a long list scrolls inside it. */
	.list {
		flex: 0 1 auto;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	.list > :global(ul) {
		min-height: 0;
		/* Room for the ring around a focused play button, which the scrolling would cut off. */
		margin-inline: -6px;
		padding-inline: 6px;
		overflow-y: auto;
		scroll-snap-type: y proximity;
		scroll-padding-top: 1.25rem;
	}
	.list > :global(ul > li) {
		scroll-snap-align: start;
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
			padding-inline: 20px;
		}
	}
	@media (max-width: 640px) and (orientation: portrait),
		(max-height: 560px) and (orientation: landscape) {
		.review {
			flex: 0 1 auto;
			padding: 14px var(--score-inset) 6px;
			gap: 0;
		}
		/* The play buttons say it, and the rows get the height. */
		p {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		.actions {
			flex: none;
			padding-block: 8px 6px;
			gap: 8px;
		}
	}
	/* On a laptop the list has one side to itself, and what to do next goes under the score. */
	@media (min-width: 861px) and (min-height: 561px) {
		.review:has(.list) {
			display: contents;
		}
		.list {
			grid-area: 1 / 2 / span 2;
			padding: 20px 28px 13px;
		}
		.review:has(.list) .actions {
			grid-area: 2 / 1;
			align-self: start;
			padding: 13px 28px;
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
		.title {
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
