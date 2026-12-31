<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { spokenName } from '../music.ts';
	import { listOf, type ProgressBar } from '../progress.ts';

	interface Props {
		bars: readonly ProgressBar[];
		/** What a bar stands for, such as "chord". */
		noun: string;
		/** Bars on their sides, for names too long to sit under a column. */
		sideways?: boolean;
	}
	let { bars, noun, sideways: alwaysSideways = false }: Props = $props();
	/** Fifteen keys and their percentages do not fit side by side on a phone or a small tablet. */
	const phone = new MediaQuery('max-width: 760px', false);
	/** Fewer than this leave gaps between columns wider than the columns. */
	const FEWEST_COLUMNS = 8;
	const asked = $derived(bars.filter((bar) => bar.percent !== null));
	const sideways = $derived(alwaysSideways || phone.current || asked.length < FEWEST_COLUMNS);
	const isWeak = (bar: ProgressBar) => bar.weakness !== null;
	/** A list runs from weakest to strongest. Columns keep the order of a keyboard, or of the keys. */
	const weakest = $derived(
		sideways ? bars.filter(isWeak).toSorted((a, b) => (a.weakness ?? 0) - (b.weakness ?? 0)) : []
	);
	const others = $derived(
		sideways
			? asked.filter((bar) => !isWeak(bar)).toSorted((a, b) => (a.percent ?? 0) - (b.percent ?? 0))
			: asked
	);
	const unasked = $derived(bars.filter((bar) => bar.percent === null));
	const label = $derived(
		`Share correct: ${[...weakest, ...others, ...unasked]
			.map(
				({ name, percent }) =>
					`${spokenName(name)} ${percent === null ? 'not asked yet' : `${percent}%`}`
			)
			.join(', ')}`
	);
</script>

{#snippet column(bar: ProgressBar)}
	<div
		class={['column', { weak: isWeak(bar) }]}
		style:--share={(bar.percent ?? 0) / 100}
		title={`${bar.percent}% of ${bar.total} ${bar.total === 1 ? 'answer' : 'answers'}`}
	>
		<span class="percent">{bar.percent}%</span>
		<span class="track"><span class="bar"></span></span>
		<span class="name">{bar.name}</span>
	</div>
{/snippet}

<div role="img" aria-label={label}>
	<div class={['chart', { sideways, stacked: alwaysSideways }]}>
		{#each weakest as bar (bar.subject)}
			{@render column(bar)}
		{/each}
		{#if weakest.length && others.length}
			<span class="others">The other {noun}s</span>
		{/if}
		{#each others as bar (bar.subject)}
			{@render column(bar)}
		{/each}
	</div>
	{#if unasked.length}
		<span class="unasked">
			<span class="others">Not asked yet</span>
			{listOf(unasked.map((bar) => bar.name))}
		</span>
	{/if}
</div>

<style>
	.chart {
		height: 268px;
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: minmax(0, 1fr);
		gap: clamp(3px, 1vw, 14px);
		align-items: end;
	}
	.column {
		height: 100%;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
	}
	.percent {
		margin-bottom: 4px;
		color: var(--subtle);
		font-size: 0.875rem;
		line-height: 1.43;
		font-variant-numeric: tabular-nums;
		text-align: center;
	}
	.track {
		display: contents;
	}
	.bar {
		width: 100%;
		max-width: 52px;
		height: calc(var(--share) * 200px);
		border-radius: 4px 4px 0 0;
		background: var(--quiet-bar);
		transform-origin: bottom;
	}
	.name {
		width: 100%;
		padding-top: 8px;
		border-top: 1px solid var(--ink);
		text-align: center;
		font-weight: 600;
		line-height: 1.333;
		white-space: nowrap;
	}
	.weak .percent {
		color: var(--ink);
		font-weight: 600;
	}
	.weak .bar {
		background: var(--ink);
	}
	.sideways {
		height: auto;
		grid-auto-flow: row;
		grid-template-columns: max-content minmax(0, 1fr) max-content;
		gap: 10px 12px;
	}
	.sideways .column {
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: subgrid;
		align-items: center;
		height: auto;
	}
	.sideways .name {
		grid-column: 1;
		grid-row: 1;
		padding: 0;
		border: 0;
		text-align: left;
	}
	/* The whole hundred, so that nothing right still draws something. */
	.sideways .track {
		grid-column: 2;
		grid-row: 1;
		height: 24px;
		border-radius: 0 4px 4px 0;
		background: var(--muted);
		display: block;
		overflow: hidden;
	}
	.sideways .bar {
		width: calc(var(--share) * 100%);
		max-width: none;
		height: 100%;
		border-radius: 0 4px 4px 0;
		display: block;
		transform-origin: left;
	}
	/* Thinner, so the ones that need work stand out. */
	.sideways .column:not(.weak) .track {
		height: 12px;
	}
	.others {
		grid-column: 1 / -1;
		margin-top: 14px;
	}
	.others {
		color: var(--subtle);
		font-size: 0.875rem;
		line-height: 24px;
	}
	.unasked {
		margin-top: 24px;
		display: block;
		font-weight: 600;
	}
	.unasked .others {
		display: block;
		margin-top: 0;
		font-weight: 400;
	}
	/* On the smallest phones a long name and its share go above the bar, which takes the whole row. */
	@media (max-width: 350px) {
		.stacked {
			grid-template-columns: minmax(0, 1fr) max-content;
		}
		.stacked .column {
			row-gap: 4px;
		}
		.stacked .percent {
			grid-column: 2;
		}
		.stacked .track {
			grid-column: 1 / -1;
			grid-row: 2;
		}
	}
	.sideways .percent {
		grid-column: 3;
		grid-row: 1;
		margin: 0;
		text-align: right;
	}
	@media (prefers-reduced-motion: no-preference) {
		.bar {
			animation: grow 0.45s cubic-bezier(0.2, 0.8, 0.3, 1) backwards;
		}
	}
	@keyframes grow {
		from {
			scale: 1 0;
		}
	}
</style>
