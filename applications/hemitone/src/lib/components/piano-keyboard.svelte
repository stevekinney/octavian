<script lang="ts">
	import { isBlackPitchClass, noteLabel, spokenName, type Spelling } from '../music.ts';
	import { keyForNote, shortcutForNote } from '../practice-scope.ts';
	import MarkIcon from './mark-icon.svelte';

	interface Props {
		spelling: Spelling;
		/** Keys that belong to the question. The rest are grayed out. */
		available: readonly number[];
		/** After a miss every key sounds, including ones that were not a choice. */
		comparing?: boolean;
		disabled?: boolean;
		right?: number | null;
		wrong?: number | null;
		/** The key the walk between two notes is on. */
		step?: number | null;
		onpress: (pitchClass: number) => void;
	}
	let {
		spelling,
		available,
		comparing = false,
		disabled = false,
		right = null,
		wrong = null,
		step = null,
		onpress
	}: Props = $props();
	/** Each black key straddles this line between white keys, counted from the left. */
	const BLACK_AT: Record<number, number> = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 };
</script>

<div class="keys" role="group" aria-label="Piano keyboard">
	{#each { length: 12 }, pitchClass (pitchClass)}
		{const black = $derived(isBlackPitchClass(pitchClass))}
		{const name = $derived(noteLabel(pitchClass, spelling))}
		{const outside = $derived(!comparing && !available.includes(pitchClass))}
		{const marked = $derived(pitchClass === right || pitchClass === wrong)}
		<button
			type="button"
			class={{ black, outside, wrong: pitchClass === wrong }}
			style:left={black ? `${(BLACK_AT[pitchClass]! / 7) * 100}%` : undefined}
			aria-label={spokenName(name) +
				(pitchClass === right ? ', the answer' : pitchClass === wrong ? ', your guess' : '')}
			aria-keyshortcuts={shortcutForNote(pitchClass)}
			aria-disabled={disabled || outside ? 'true' : undefined}
			onclick={() => {
				if (!disabled && !outside) onpress(pitchClass);
			}}
		>
			{#if pitchClass === right}
				<span class="mark dot pop"></span>
			{:else if pitchClass === wrong}
				<span class="mark cross pop"><MarkIcon kind="cross" size={14} /></span>
			{:else if pitchClass === step && !marked}
				<span class="mark step"></span>
			{/if}
			<span class={{ 'key-name': !black }}>{name}</span>
			{#if black}<kbd class="key" aria-hidden="true">{keyForNote(pitchClass)}</kbd>{/if}
		</button>
	{/each}
</div>

<style>
	/* Ivory and ebony in both themes: it is a picture of a piano before it is a set of buttons. */
	.keys {
		position: relative;
		height: 300px;
		border: 1px solid var(--black);
		border-radius: 9px;
		background: #ffffff;
		display: grid;
		grid-auto-flow: column;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		overflow: hidden;
	}
	button {
		padding: 0 0 14px;
		border: 0;
		border-left: 1px solid var(--black);
		background: #ffffff;
		color: var(--black);
		font: 600 1rem/1.25 var(--sans);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 10px;
		white-space: nowrap;
		cursor: pointer;
	}
	button:first-child {
		border-left: 0;
	}
	button.wrong {
		background: #eff0f0;
	}
	button.outside {
		background: #d9dbdb;
		color: #525656;
	}
	button[aria-disabled] {
		cursor: default;
	}
	button:hover:not([aria-disabled], .black) {
		background: #eff0f0;
	}
	button:focus-visible {
		outline: 3px solid var(--black);
		outline-offset: -6px;
	}
	button.black {
		position: absolute;
		top: 0;
		z-index: 1;
		width: 8.6%;
		height: 60%;
		padding: 0 0 10px;
		transform: translateX(-50%);
		border: 0;
		border-radius: 0 0 7px 7px;
		background: var(--black);
		color: #ffffff;
		font: 500 0.875rem/1.43 var(--sans);
		gap: 8px;
	}
	button.black:hover:not([aria-disabled]) {
		background: #333636;
	}
	button.black.outside {
		background: #6a6e6e;
		color: #ffffff;
	}
	button.black:focus-visible {
		outline-color: #ffffff;
	}
	.mark {
		--size: 32px;
		width: var(--size);
		height: var(--size);
		border-radius: 50%;
		display: grid;
		place-items: center;
	}
	.black .mark {
		--size: 22px;
	}
	.dot {
		background: var(--dot);
		box-shadow: 0 0 0 1.5px var(--black);
	}
	.cross {
		box-shadow: inset 0 0 0 1.5px currentColor;
	}
	.step {
		background: #ffffff;
		box-shadow:
			0 0 0 2px var(--black),
			0 0 0 4px #ffffff;
	}
	@media (max-width: 860px), (max-height: 560px) and (orientation: landscape) {
		.keys {
			height: 224px;
		}
		button.black {
			width: 11%;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		button {
			transition: translate 0.08s;
		}
		button:active:not([aria-disabled]) {
			translate: 0 4px;
		}
	}
	@media (max-width: 640px) and (orientation: portrait),
		(max-height: 560px) and (orientation: landscape) {
		.keys {
			flex: 2 1 150px;
			height: auto;
		}
		/* Clear of the black keys, which reach further down a short keyboard. */
		.mark {
			--size: 26px;
		}
		.black .mark {
			--size: 22px;
		}
	}
	@media (max-height: 560px) and (orientation: landscape) {
		.keys {
			flex: 1.2 1 0;
		}
	}
</style>
