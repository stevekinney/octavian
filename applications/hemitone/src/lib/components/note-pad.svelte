<script lang="ts">
	import { isBlackPitchClass, pitchClassName, spokenName, type Spelling } from '../music.ts';
	import { keyForNote, shortcutForNote } from '../practice-scope.ts';
	import ChosenTick from './chosen-tick.svelte';
	import MarkIcon from './mark-icon.svelte';

	interface Props {
		label: string;
		spelling: Spelling;
		/** Notes switched on. Leave out for a pad of answers. */
		chosen?: readonly number[];
		/** Notes that can be pressed. Everything can be by default. */
		available?: readonly number[];
		/** Nothing can be pressed for a moment, without graying the notes. */
		quiet?: boolean;
		right?: number | null;
		wrong?: number | null;
		onpress: (pitchClass: number) => void;
	}
	let {
		label,
		spelling,
		chosen,
		available,
		quiet = false,
		right = null,
		wrong = null,
		onpress
	}: Props = $props();

	// The twelve notes keep a piano's two rows: sharps above, between the naturals beside them.
	const COLUMNS = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13];
	const answers = $derived(chosen === undefined);
	function parts(pitchClass: number): string[] {
		return pitchClassName(pitchClass, answers || spelling !== 'both' ? spelling : 'sharp').split(
			' / '
		);
	}
	function description(pitchClass: number, names: string[]): string {
		const name = spokenName(names.join(' / '));
		if (pitchClass === right) return `${name}, the answer`;
		if (pitchClass === wrong) return `${name}, your guess`;
		return name;
	}
</script>

<div class="pad" role="group" aria-label={label}>
	{#each COLUMNS as column, pitchClass (pitchClass)}
		{const names = $derived(parts(pitchClass))}
		{const off = $derived(!quiet && available !== undefined && !available.includes(pitchClass))}
		<button
			type="button"
			class={[
				'squash',
				{
					on: chosen?.includes(pitchClass),
					right: pitchClass === right,
					wrong: pitchClass === wrong
				}
			]}
			style:grid-row={isBlackPitchClass(pitchClass) ? 1 : 2}
			style:grid-column={`${column} / span 2`}
			aria-pressed={chosen ? chosen.includes(pitchClass) : undefined}
			aria-keyshortcuts={answers ? shortcutForNote(pitchClass) : undefined}
			aria-disabled={off ? 'true' : undefined}
			aria-label={description(pitchClass, names)}
			onclick={() => {
				if (!off && !quiet) onpress(pitchClass);
			}}
		>
			{#if chosen?.includes(pitchClass)}<ChosenTick />{/if}
			{#if pitchClass === right}<span class="dot pop"></span>{/if}
			{#if pitchClass === wrong}<MarkIcon kind="cross" />{/if}
			<span class={{ 'key-name': answers && !names[1] && !isBlackPitchClass(pitchClass) }}>
				{names[0]}{#if names[1]}<span class="wide-only">{` / ${names[1]}`}</span>{/if}
			</span>
			{#if answers && isBlackPitchClass(pitchClass)}<kbd class="key" aria-hidden="true">
					{keyForNote(pitchClass)}
				</kbd>{/if}
		</button>
	{/each}
</div>

<style>
	.pad {
		display: grid;
		grid-template-columns: repeat(14, minmax(0, 1fr));
		gap: 6px 4px;
	}
	button {
		position: relative;
		min-height: 48px;
		padding: 0 2px;
		border: 1px solid var(--control);
		border-radius: 9px;
		background: var(--face);
		color: var(--ink);
		font: 600 0.9375rem/1.333 var(--sans);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		white-space: nowrap;
		cursor: pointer;
	}
	button:hover:not([aria-disabled]) {
		border-color: var(--ink);
	}
	/* The tick goes in the corner, and the name moves down to clear it. */
	.on {
		--tick: 8px;
		--tick-inset: 4px;
		padding-top: 8px;
		border-color: var(--ink);
		background: var(--chosen);
		box-shadow: inset 0 0 0 1px var(--ink);
	}
	.right {
		border-color: var(--ink);
		background: var(--ink);
		color: var(--paper);
	}
	.wrong,
	button[aria-disabled] {
		background: var(--muted);
	}
	button[aria-disabled] {
		border-color: var(--edge);
		color: var(--subtle);
		cursor: default;
	}
	.right[aria-disabled] {
		border-color: var(--ink);
		background: var(--ink);
		color: var(--paper);
	}
	.dot {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--dot);
	}
	@media (max-width: 860px), (max-height: 560px) and (orientation: landscape) {
		button {
			flex-direction: column;
			gap: 3px;
		}
		/* Above the name without pushing it off the line it shares with its neighbours. */
		.dot {
			position: absolute;
			top: 5px;
			left: 50%;
			width: 8px;
			height: 8px;
			margin-left: -4px;
		}
	}
</style>
