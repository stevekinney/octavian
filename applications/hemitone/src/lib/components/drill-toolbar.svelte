<script lang="ts" generics="Question, Answer">
	import { onMount } from 'svelte';
	import type { DrillSession } from '../learning/drills/index.ts';
	import SettingsButton from './settings-button.svelte';
	import SetStrip from './set-strip.svelte';

	interface Props {
		summary: string;
		session: DrillSession<Question, Answer>;
		/** Questions in the set, or zero for no limit. */
		setLength: number;
		unit?: 'question' | 'card';
		settingsButton?: HTMLButtonElement | null;
		onopen: () => void;
		onrestart: () => void;
		/** Leaves a set of only the misses. Left out when the set already uses the usual settings. */
		back?: { readonly label: string; readonly onclick: () => void } | null;
	}
	let {
		summary,
		session,
		setLength,
		unit = 'question',
		settingsButton = $bindable(null),
		onopen,
		onrestart,
		back = null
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
	<div class="scope">
		<SettingsButton {summary} bind:element={settingsButton} onclick={onopen} />
		{#if back}
			<button type="button" class="text-button" disabled={!mounted} onclick={back.onclick}>
				{back.label}
			</button>
		{/if}
	</div>
	<div class="progress">
		<!-- Their room is kept from the start, so the first answer never pushes the drill down. -->
		<div class={['ends', { waiting: session.answers.length === 0 || finished }]}>
			<button type="button" class="text-button" onclick={onrestart}>Restart set</button>
			<button type="button" class="text-button" onclick={() => session.finish()}>Finish set</button>
		</div>
		<span class="count">{count}</span>
		{#if setLength > 0 && setLength <= LONGEST_STRIP}
			<SetStrip
				results={session.answers.map((entry) => entry.correct)}
				length={setLength}
				asking={session.phase === 'ask'}
				{finished}
			/>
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
	.scope {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 0 14px;
		min-width: 0;
	}
	/* Everything stands on one line, level with the bottom of the settings button. */
	.progress {
		display: flex;
		align-items: flex-end;
		gap: 14px;
		min-width: 0;
		min-height: 44px;
		margin-left: auto;
	}
	.toolbar .text-button {
		display: flex;
		align-items: flex-end;
	}
	.ends {
		display: flex;
		gap: 14px;
	}
	.waiting {
		visibility: hidden;
	}
	@media (max-width: 520px) {
		.progress {
			width: 100%;
			justify-content: space-between;
			gap: 8px;
		}
		.ends {
			order: 1;
			gap: 10px;
		}
	}
	.count {
		color: var(--subtle);
		font-weight: 500;
		line-height: 20px;
		white-space: nowrap;
	}
</style>
