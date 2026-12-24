<script lang="ts">
	import Button from '@lostgradient/cinder/button';
	import {
		FEWEST_STRINGS,
		HIGHEST_OPEN_STRING,
		LOWEST_OPEN_STRING,
		MOST_STRINGS,
		tuningSpelling,
		withLowerString
	} from '../fretboard.ts';
	import { midiLabel, spokenName } from '../music.ts';
	import type { SavedTunings } from '../saved-tunings.svelte.ts';
	import TuningKeeper from './tuning-keeper.svelte';
	import TuningMenu from './tuning-menu.svelte';

	interface Props {
		id: string;
		tuning: readonly number[];
		saved: SavedTunings;
		/** `heard` is what changed: the one string that moved, or all of them. */
		onchange: (tuning: readonly number[], heard: readonly number[]) => void;
	}
	let { id, tuning, saved, onchange }: Props = $props();

	const spelling = $derived(tuningSpelling(tuning));
	function retune(index: number, midi: number) {
		onchange(tuning.with(index, midi), [midi]);
	}
	function addString() {
		const next = withLowerString(tuning);
		onchange(next, [next[0]!]);
	}
</script>

<div class="tuning-settings">
	<TuningMenu {id} {tuning} {saved} onchange={(notes) => onchange(notes, notes)} />
	<div
		class="strings"
		role="group"
		aria-label="Strings, low to high"
		style:--half={Math.ceil(tuning.length / 2)}
	>
		{#each tuning as midi, index (tuning.length - index)}
			{const number = $derived(tuning.length - index)}
			{const label = $derived(midiLabel(midi, spelling))}
			<div class="string" role="group" aria-label={`String ${number}`}>
				<button
					type="button"
					aria-label={`Tune string ${number} up`}
					disabled={midi >= HIGHEST_OPEN_STRING}
					onclick={() => retune(index, midi + 1)}
				>
					<svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
						<path d="M3 9h12M9 3v12" />
					</svg>
				</button>
				<span class="note" aria-hidden="true">{label}</span>
				<span class="cinder-sr-only" aria-live="polite">{spokenName(label)}</span>
				<button
					type="button"
					aria-label={`Tune string ${number} down`}
					disabled={midi <= LOWEST_OPEN_STRING}
					onclick={() => retune(index, midi - 1)}
				>
					<svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
						<path d="M3 9h12" />
					</svg>
				</button>
			</div>
		{/each}
	</div>
	<!-- The strings above show how many there are. A screen reader hears it. -->
	<span class="cinder-sr-only" aria-live="polite">{tuning.length} strings</span>
	<div class="actions">
		<Button
			variant="secondary"
			disabled={tuning.length <= FEWEST_STRINGS}
			onclick={() => onchange(tuning.slice(1), [])}
		>
			Remove low string
		</Button>
		<Button
			variant="secondary"
			disabled={tuning.length >= MOST_STRINGS || tuning[0]! <= LOWEST_OPEN_STRING}
			onclick={addString}
		>
			Add low string
		</Button>
	</div>
	<TuningKeeper menu={id} {tuning} {saved} />
</div>

<style>
	.tuning-settings {
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.strings {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(44px, 1fr));
		gap: 6px;
	}
	/* Seven or eight do not fit across a phone, so they go in two even rows. */
	@container (max-width: 390px) {
		.strings:has(> :nth-child(7)) {
			grid-template-columns: repeat(var(--half), minmax(0, 1fr));
		}
	}
	/* Six strings stay on one row on the narrowest phones. */
	@container (max-width: 310px) {
		.strings {
			grid-template-columns: repeat(auto-fit, minmax(40px, 1fr));
			gap: 4px;
		}
	}
	/* The whole of it shows at once, beside the whole neck. */
	@media (max-height: 560px) and (orientation: landscape) {
		.tuning-settings {
			gap: 4px;
		}
		.note {
			line-height: 0.875rem !important;
		}
	}
	.string {
		min-width: 0;
		border: 1px solid var(--control);
		border-radius: 10px;
		display: flex;
		flex-direction: column;
		align-items: stretch;
	}
	button {
		height: 44px;
		padding: 0;
		border: 0;
		border-radius: 9px;
		background: transparent;
		color: var(--ink);
		display: grid;
		place-items: center;
		cursor: pointer;
		touch-action: manipulation;
	}
	button:hover:not(:disabled) {
		background: color-mix(in srgb, var(--ink) 8%, transparent);
	}
	button:disabled {
		opacity: 0.4;
		cursor: default;
	}
	path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}
	.note {
		font: 600 1.0625rem/2rem var(--sans);
		text-align: center;
		white-space: nowrap;
	}
	.actions {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 6px;
	}
	.actions > :global(*) {
		min-height: 44px;
		padding-inline: 4px;
		font-size: 0.875rem;
		white-space: nowrap;
	}
</style>
