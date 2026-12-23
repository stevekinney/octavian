<script lang="ts" generics="Question, Answer">
	import { onMount } from 'svelte';
	import type { DrillSession } from '../learning/drills/index.ts';
	import SetStrip from './set-strip.svelte';

	interface Props {
		summary: string;
		session: DrillSession<Question, Answer>;
		/** Questions in the set, or zero for no limit. */
		setLength: number;
		unit?: 'question' | 'card';
		settingsButton?: HTMLButtonElement | null;
		onopen: () => void;
	}
	let {
		summary,
		session,
		setLength,
		unit = 'question',
		settingsButton = $bindable(null),
		onopen
	}: Props = $props();

	// Until the page's script runs, a press would do nothing, so the button does not take one.
	let mounted = $state(false);
	onMount(() => {
		mounted = true;
	});

	// A long set would push the strip off the line, so only the count shows past forty.
	const LONGEST_STRIP = 40;
	const finished = $derived(session.phase === 'done');
	const count = $derived.by(() => {
		if (finished) return `${session.rightCount} right, ${session.missedCount} missed`;
		if (session.phase === 'idle' && session.answers.length === 0)
			return setLength ? `${setLength} ${unit}s` : 'No limit';
		const label = unit === 'card' ? 'Card' : 'Question';
		const number = Math.max(1, session.questionNumber);
		return `${label} ${number}${setLength ? ` of ${setLength}` : ''}`;
	});
</script>

<div class="toolbar">
	<button
		bind:this={settingsButton}
		type="button"
		class="settings"
		aria-haspopup="dialog"
		disabled={!mounted}
		onclick={onopen}
	>
		<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
			<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
				<path d="M2 5h6M13 5h3M2 13h3M10 13h6" />
				<circle cx="10.5" cy="5" r="2.3" />
				<circle cx="7.5" cy="13" r="2.3" />
			</g>
		</svg>
		<span>{summary}</span>
	</button>
	<div class="progress">
		<span class="count">{count}</span>
		{#if setLength > 0 && setLength <= LONGEST_STRIP}
			<SetStrip
				results={session.answers.map((entry) => entry.correct)}
				length={setLength}
				asking={session.phase === 'ask'}
				{finished}
			/>
		{/if}
		{#if session.answers.length > 0 && !finished}
			<button type="button" class="text-button" onclick={() => session.finish()}>Finish set</button>
		{/if}
	</div>
</div>

<style>
	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0 32px;
		min-height: 44px;
	}
	.settings {
		max-width: 100%;
		min-height: 44px;
		padding: 6px 14px;
		border: 1px solid var(--control);
		border-radius: 10px;
		background: var(--face);
		color: var(--ink);
		font: 500 0.9375rem/1.333 var(--sans);
		display: flex;
		align-items: center;
		gap: 10px;
		text-align: left;
		cursor: pointer;
	}
	.settings:hover {
		background: var(--muted);
	}
	.settings svg {
		flex: none;
	}
	.progress {
		display: flex;
		align-items: center;
		gap: 14px;
		min-width: 0;
		min-height: 44px;
	}
	/* On its own line from the start, so "Finish set" arriving never pushes the drill down. */
	@media (max-width: 520px) {
		.progress {
			width: 100%;
		}
	}
	.count {
		color: var(--subtle);
		font-weight: 500;
		white-space: nowrap;
	}
</style>
