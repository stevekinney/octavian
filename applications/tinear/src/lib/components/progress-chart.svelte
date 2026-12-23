<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { spokenName } from '../music.ts';
	import type { ProgressBar } from '../progress.ts';

	interface Props {
		bars: readonly ProgressBar[];
		/** Bars on their sides, for names too long to sit under a column. */
		sideways?: boolean;
	}
	let { bars, sideways: alwaysSideways = false }: Props = $props();
	/** Twelve percentages do not fit side by side on a phone. */
	const phone = new MediaQuery('max-width: 600px', false);
	const sideways = $derived(alwaysSideways || phone.current);
	const label = $derived(
		`Share correct: ${bars
			.map(
				({ name, percent }) =>
					`${spokenName(name)} ${percent === null ? 'not asked yet' : `${percent}%`}`
			)
			.join(', ')}`
	);
</script>

<div class={['chart', { sideways }]} role="img" aria-label={label}>
	{#each bars as bar (bar.subject)}
		<div
			class={['column', { weak: bar.weak }]}
			style:--share={(bar.percent ?? 0) / 100}
			title={bar.percent === null
				? 'Not asked yet'
				: `${bar.percent}% of ${bar.total} ${bar.total === 1 ? 'answer' : 'answers'}`}
		>
			<span class="percent">{bar.percent === null ? '' : `${bar.percent}%`}</span>
			<span class="bar"></span>
			<span class="name">{bar.name}</span>
		</div>
	{/each}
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
	.sideways .bar {
		grid-column: 2;
		grid-row: 1;
		width: calc(var(--share) * 100%);
		max-width: none;
		height: 24px;
		border-radius: 0 4px 4px 0;
		transform-origin: left;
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
