<script lang="ts">
	import Checkbox from '@lostgradient/cinder/checkbox';
	import { tuningSpelling } from '../fretboard.ts';
	import { midiLabel } from '../music.ts';
	import { shortScreen, uprightPhone } from '../phone-layout.svelte.ts';

	interface Props {
		tuning: readonly number[];
		fretCount: number;
		frets: readonly [number, number];
		strings: readonly number[];
		onfrets: (frets: [number, number]) => void;
		onstrings: (strings: number[]) => void;
	}
	let { tuning, fretCount, frets, strings, onfrets, onstrings }: Props = $props();

	/** Sideways on a phone the whole neck shows at once, down to its fret numbers. */
	const rowHeight = $derived(shortScreen.current ? 24 : uprightPhone.current ? 46 : 36);
	let track = $state<HTMLElement>();
	let dragging = $state<number | null>(null);
	/** Highest string first, as the neck is drawn. */
	const rows = $derived(tuning.map((midi, index) => ({ midi, index })).toReversed());
	const spelling = $derived(tuningSpelling(tuning));
	const height = $derived(rows.length * rowHeight);
	const markers = $derived(
		[3, 5, 7, 9, 12, 15, 17, 19, 21, 24].filter((fret) => fret <= fretCount)
	);

	/** Between the wires of a fret, across the neck. */
	const middleOf = (fret: number) => `${((fret - 0.5) / fretCount) * 100}%`;

	function setFret(handle: number, fret: number) {
		const next = Math.max(0, Math.min(fretCount, fret));
		onfrets(
			handle === 0 ? [Math.min(next, frets[1]), frets[1]] : [frets[0], Math.max(next, frets[0])]
		);
	}
	function drag(event: PointerEvent) {
		if (dragging === null || !track) return;
		const box = track.getBoundingClientRect();
		setFret(dragging, Math.round(((event.clientX - box.left) / box.width) * fretCount));
	}
	function handleKeydown(event: KeyboardEvent, handle: number) {
		const steps: Record<string, number> = {
			ArrowLeft: -1,
			ArrowDown: -1,
			ArrowRight: 1,
			ArrowUp: 1,
			PageDown: -5,
			PageUp: 5
		};
		const fret =
			event.key === 'Home'
				? 0
				: event.key === 'End'
					? fretCount
					: event.key in steps
						? frets[handle]! + steps[event.key]!
						: null;
		if (fret === null) return;
		event.preventDefault();
		setFret(handle, fret);
	}
</script>

{#snippet neck()}
	<svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
		{#each { length: fretCount + 1 }, fret (fret)}
			<line
				class="wire"
				x1={(fret / fretCount) * 100}
				x2={(fret / fretCount) * 100}
				y2={height}
				vector-effect="non-scaling-stroke"
			/>
		{/each}
		{#each rows as { index }, row (index)}
			<line
				class={{ off: !strings.includes(index) }}
				x2="100"
				y1={(row + 0.5) * rowHeight}
				y2={(row + 0.5) * rowHeight}
				stroke-width={1 + (row / Math.max(1, rows.length - 1)) * 2.4}
				vector-effect="non-scaling-stroke"
			/>
		{/each}
	</svg>
	{#each markers as fret (fret)}
		<span class="inlay" style:left={middleOf(fret)}></span>
	{/each}
{/snippet}

<div class="where" style:--row={`${rowHeight}px`}>
	<span class="field-label">Where on the neck</span>
	<div class="neck">
		<div class="strings" role="group" aria-label="Strings">
			{#each rows as { midi, index } (index)}
				<Checkbox
					id={`neck-string-${tuning.length - index}`}
					label={midiLabel(midi, spelling)}
					aria-label={`String ${tuning.length - index}, ${midiLabel(midi, spelling)}`}
					checked={strings.includes(index)}
					onValueChange={(on: boolean) =>
						onstrings(
							on
								? [...strings, index].toSorted((a, b) => a - b)
								: strings.filter((entry) => entry !== index)
						)}
				/>
			{/each}
		</div>
		<div class="track" style:height={`${height}px`} bind:this={track}>
			{@render neck()}
			<!-- The frets in use, filled like any other choice that is on. -->
			<div
				class="lit"
				style:clip-path={`inset(0 ${(1 - frets[1] / fretCount) * 100}% 0 ${(frets[0] / fretCount) * 100}%)`}
			>
				{@render neck()}
			</div>
			<div class="numbers" aria-hidden="true">
				{#each markers as fret (fret)}
					<span class={{ extra: fret === 17 || fret > 19 }} style:left={middleOf(fret)}>
						{fret}
					</span>
				{/each}
			</div>
			{#each ['Lowest fret', 'Highest fret'] as label, handle (label)}
				<div
					class={[
						'handle',
						{ front: dragging === handle || (handle === 0 && frets[0] > fretCount / 2) }
					]}
					role="slider"
					tabindex="0"
					aria-label={label}
					aria-valuemin={handle ? frets[0] : 0}
					aria-valuemax={handle ? fretCount : frets[1]}
					aria-valuenow={frets[handle]}
					style:left={`${(frets[handle]! / fretCount) * 100}%`}
					onpointerdown={(event) => {
						dragging = handle;
						event.currentTarget.setPointerCapture(event.pointerId);
					}}
					onpointermove={drag}
					onpointerup={() => (dragging = null)}
					onpointercancel={() => (dragging = null)}
					onkeydown={(event) => handleKeydown(event, handle)}
				>
					<span>{frets[handle]}</span>
				</div>
			{/each}
		</div>
	</div>
	<p>Drag either handle to set the frets. Untick a string to leave it out.</p>
</div>

<style>
	.where {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.neck {
		display: flex;
		gap: 26px;
	}
	/* The fret numbers sit above the neck, clear of the strings. */
	.strings,
	.track {
		margin-top: 34px;
	}
	.strings {
		flex: none;
		display: flex;
		flex-direction: column;
	}
	.strings :global(label) {
		font-weight: 600;
	}
	.strings :global(.cinder-checkbox-field) {
		height: var(--row);
		min-height: 0;
		align-content: center;
	}
	.track {
		--string: var(--edge);
		--wire: var(--edge);
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		margin-bottom: 24px;
		background: var(--face);
		box-shadow: inset 0 0 0 1px var(--edge);
		container-type: inline-size;
	}
	.lit {
		--string: var(--ink);
		--wire: var(--control);
		position: absolute;
		inset: 0;
		background: var(--chosen);
	}
	svg {
		display: block;
		width: 100%;
		height: 100%;
	}
	line {
		stroke: var(--string);
	}
	.wire,
	.off {
		stroke: var(--wire);
	}
	.wire {
		stroke-width: 1;
	}
	.inlay {
		position: absolute;
		top: 50%;
		width: 8px;
		height: 8px;
		margin: -4px 0 0 -4px;
		border-radius: 50%;
		background: var(--wire);
	}
	.numbers span {
		position: absolute;
		top: calc(100% + 4px);
		translate: -50%;
		color: var(--subtle);
		font-size: 0.75rem;
		line-height: 1.25rem;
	}
	/* Two digits need more room than the narrowest frets have. */
	@container (max-width: 200px) {
		.extra {
			display: none;
		}
	}
	.handle {
		position: absolute;
		top: -34px;
		bottom: 0;
		width: 44px;
		margin-left: -22px;
		display: flex;
		flex-direction: column;
		align-items: center;
		touch-action: none;
		cursor: ew-resize;
	}
	.handle.front {
		z-index: 1;
	}
	.handle::before {
		content: '';
		order: 1;
		flex: 1;
		width: 4px;
		background: var(--ink);
	}
	.handle span {
		min-width: 34px;
		height: 34px;
		padding: 0 6px;
		border-radius: 9px;
		background: var(--ink);
		color: var(--paper);
		font: 600 0.9375rem/34px var(--sans);
		text-align: center;
		user-select: none;
	}
	.handle:focus-visible {
		outline: none;
	}
	.handle:focus-visible span {
		box-shadow:
			0 0 0 2px var(--face),
			0 0 0 5px var(--dot);
	}
	p {
		margin: 0;
		color: var(--subtle);
	}
	@media (max-height: 560px) and (orientation: landscape) {
		.where {
			gap: 4px;
		}
		.track {
			margin-bottom: 20px;
		}
		.numbers span {
			top: 100%;
		}
	}
</style>
