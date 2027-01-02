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
		back?: { readonly to: string; readonly onclick: () => void } | null;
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
	const counting = $derived(!finished && (session.phase !== 'idle' || session.answers.length > 0));
	const count = $derived.by(() => {
		if (finished) return `${session.rightCount} right, ${session.missedCount} missed`;
		if (session.phase === 'idle' && session.answers.length === 0)
			return setLength ? `${setLength} ${unit}s` : 'No limit';
		const number = Math.max(1, session.questionNumber);
		return `${number}${setLength ? ` of ${setLength}` : ''}`;
	});
</script>

<div class="toolbar">
	<div class={['scope', { narrowed: back, crowded: session.answers.length > 0 && !finished }]}>
		<SettingsButton {summary} bind:element={settingsButton} onclick={onopen} />
		{#if back}
			<button
				type="button"
				class="text-button"
				title={`Back to ${back.to}`}
				disabled={!mounted}
				onclick={back.onclick}
			>
				<svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
					<path
						d="M15 9H3.500M8 4 3 9l5 5"
						fill="none"
						stroke="currentColor"
						stroke-width="1.7"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
				<span class="long">Back to{' '}</span><span class="usual">{back.to}</span>
			</button>
		{/if}
	</div>
	<div class="progress">
		<!-- Their room is kept from the start, so the first answer never pushes the drill down. -->
		<div class={['ends', { waiting: session.answers.length === 0, over: finished }]}>
			<button type="button" class="text-button" title="Restart set" onclick={onrestart}>
				<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
					<path
						d="M3.2 3v4h4M3.6 7a6.2 6.2 0 1 1-.8 3.4"
						fill="none"
						stroke="currentColor"
						stroke-width="1.7"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
				<span class="long">Restart set</span>
			</button>
			<button type="button" class="text-button" title="Finish set" onclick={() => session.finish()}>
				<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
					<path
						d="M4.5 16V2.6c3-1.6 5.6 1.6 9.5 0v7.2c-3.9 1.6-6.500-1.600-9.500 0"
						fill="none"
						stroke="currentColor"
						stroke-width="1.7"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
				<span class="long">Finish set</span>
			</button>
		</div>
		<span class={['count', { told: finished }]}>
			{#if counting}<span class="long">{unit === 'card' ? 'Card ' : 'Question '}</span>{/if}{count}
		</span>
		{#if !finished && setLength > 0 && setLength <= LONGEST_STRIP}
			<SetStrip
				results={session.answers.map((entry) => entry.correct)}
				length={setLength}
				asking={session.phase === 'ask'}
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
		align-items: center;
		gap: 0 14px;
		min-width: 0;
	}
	.progress {
		display: flex;
		align-items: center;
		gap: 14px;
		min-width: 0;
		min-height: 44px;
		margin-left: auto;
	}
	.toolbar .text-button {
		display: flex;
		align-items: center;
		white-space: pre;
	}
	.scope .text-button svg {
		margin-right: 6px;
	}
	.ends {
		display: flex;
		gap: 14px;
		flex: none;
	}
	.ends .text-button {
		gap: 6px;
	}
	.waiting {
		visibility: hidden;
	}
	.over {
		display: none;
	}
	/* The score under it says the same in large print, so this is only read aloud. */
	.told {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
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
		min-inline-size: 0;
		overflow-wrap: anywhere;
	}
	/* One line on a phone. The words left out are still read aloud. */
	@media (max-width: 640px) and (orientation: portrait),
		(max-height: 560px) and (orientation: landscape) {
		.toolbar {
			flex-wrap: nowrap;
			align-items: flex-start;
			gap: 12px;
		}
		.scope {
			flex: 0 1 auto;
		}
		.scope :global(.settings) {
			padding-inline: 12px;
		}
		.scope :global(.settings span) {
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
		/* The way back says what the settings are, so the button beside it needs only its picture. */
		.narrowed {
			flex: none;
			flex-wrap: nowrap;
		}
		.narrowed :global(.settings) {
			width: 44px;
			justify-content: center;
		}
		.narrowed :global(.settings span) {
			position: absolute;
			width: 1px;
			height: 1px;
			clip-path: inset(50%);
		}
		.usual {
			display: inline-block;
		}
		.usual::first-letter {
			text-transform: uppercase;
		}
		.progress {
			flex: none;
			width: auto;
			align-items: center;
			gap: 12px;
		}
		.count {
			white-space: nowrap;
		}
		.ends {
			order: 0;
			gap: 4px;
		}
		/* Both have an obvious picture, so on a phone the picture is the whole button. */
		.ends .text-button {
			width: 44px;
			justify-content: center;
		}
		.toolbar .text-button {
			align-items: center;
		}
		.waiting {
			display: none;
		}
		.long {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: pre;
		}
	}
	@media (max-width: 350px) and (orientation: portrait),
		(max-width: 760px) and (max-height: 560px) and (orientation: landscape) {
		.toolbar,
		.scope,
		.progress {
			gap: 8px;
		}
		.toolbar .text-button,
		.count {
			font-size: 0.875rem;
		}
	}
	/* The narrowest phones have room for the settings only as a picture, and for the words of the way
	   back only until the set's own buttons appear. */
	@media (max-width: 350px) and (orientation: portrait) {
		.scope :global(.settings) {
			width: 44px;
			justify-content: center;
		}
		.scope :global(.settings span) {
			position: absolute;
			width: 1px;
			height: 1px;
			clip-path: inset(50%);
		}
		.crowded .text-button {
			width: 44px;
			justify-content: center;
		}
		.crowded .text-button svg {
			margin: 0;
		}
		.crowded .usual {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
	}
	/* Upright, half a summary says less than the picture does. */
	@media (max-width: 640px) and (orientation: portrait) {
		.crowded :global(.settings) {
			width: 44px;
			justify-content: center;
		}
		.crowded :global(.settings span) {
			position: absolute;
			width: 1px;
			height: 1px;
			clip-path: inset(50%);
		}
	}
</style>
