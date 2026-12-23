<script lang="ts">
	import {
		HIGHEST_OPEN_STRING,
		LOWEST_OPEN_STRING,
		tuningSpelling,
		usualTuning
	} from '../fretboard.ts';
	import { midiLabel, spokenName } from '../music.ts';
	import { countOf } from '../practice-scope.ts';

	/** Tunes one string of the neck it sits under. */
	interface Props {
		tuning: readonly number[];
		index: number;
		onchange: (midi: number) => void;
		/** Going back to the usual pitch takes its own button away, so the focus needs a new home. */
		onback: () => void;
	}
	let { tuning, index, onchange, onback }: Props = $props();

	const midi = $derived(tuning[index]!);
	const number = $derived(tuning.length - index);
	const label = $derived(midiLabel(midi, tuningSpelling(tuning)));
	const usual = $derived(usualTuning(tuning.length)?.[index]);
	const moved = $derived(usual === undefined ? 0 : midi - usual);
	const distance = $derived(
		usual === undefined
			? ''
			: moved === 0
				? 'Standard pitch'
				: `${countOf(Math.abs(moved), 'semitone')} ${moved < 0 ? 'down' : 'up'}`
	);
</script>

<div class="tuner" role="group" aria-label={`Tune string ${number}`}>
	<div class="row">
		<button
			type="button"
			class="step"
			aria-label={`Tune string ${number} down`}
			disabled={midi <= LOWEST_OPEN_STRING}
			onclick={() => onchange(midi - 1)}
		>
			−
		</button>
		<span class="note" aria-hidden="true">{label}</span>
		<button
			type="button"
			class="step"
			aria-label={`Tune string ${number} up`}
			disabled={midi >= HIGHEST_OPEN_STRING}
			onclick={() => onchange(midi + 1)}
		>
			+
		</button>
	</div>
	<div class="row below">
		<span aria-hidden="true">{distance}</span>
		{#if usual !== undefined && moved !== 0}
			<button
				type="button"
				class="back"
				onclick={() => {
					onchange(usual);
					onback();
				}}
			>
				Back to {midiLabel(usual, 'sharp')}
			</button>
		{/if}
	</div>
	<span class="cinder-sr-only" aria-live="polite">
		{[spokenName(label), distance].filter(Boolean).join(', ')}
	</span>
</div>

<style>
	.row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 14px;
	}
	.below {
		min-height: 44px;
		color: #b4b6b6;
		font-size: 0.9375rem;
	}
	.note {
		min-width: 116px;
		color: #ffffff;
		font: 500 3.5rem/60px var(--serif);
		letter-spacing: -0.02em;
		text-align: center;
		white-space: nowrap;
	}
	button {
		padding: 0;
		border: 0;
		background: transparent;
		color: #ffffff;
		cursor: pointer;
		touch-action: manipulation;
	}
	.step {
		width: 48px;
		height: 48px;
		border: 1px solid #7d8181;
		border-radius: 10px;
		font: 500 1.375rem/1 var(--sans);
	}
	.step:hover:not(:disabled) {
		background: #232626;
	}
	.step:disabled {
		color: #7d8181;
		cursor: default;
	}
	.back {
		min-height: 44px;
		font: 500 0.9375rem/1.333 var(--sans);
		text-decoration: underline;
		text-underline-offset: 4px;
		text-decoration-thickness: 1px;
	}
	button:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
</style>
