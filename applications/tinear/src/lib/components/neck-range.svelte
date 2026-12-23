<script lang="ts">
	import { midiLabel } from '../music.ts';

	interface Props {
		tuning: readonly number[];
		fretCount: number;
		frets: readonly [number, number];
		strings: readonly number[];
		onfrets: (frets: [number, number]) => void;
		onstrings: (strings: number[]) => void;
	}
	let { tuning, fretCount, frets, strings, onfrets, onstrings }: Props = $props();

	const ROW = 46;
	let track = $state<HTMLElement>();
	let dragging = $state<number | null>(null);
	/** Highest string first, as the neck is drawn. */
	const rows = $derived(tuning.map((midi, index) => ({ midi, index })).toReversed());
	const height = $derived(rows.length * ROW - 2);
	const markers = $derived(
		[3, 5, 7, 9, 12, 15, 17, 19, 21, 24].filter((fret) => fret <= fretCount)
	);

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

<div class="where">
	<span class="field-label">Where on the neck</span>
	<div class="neck">
		<div class="strings" role="group" aria-label="Strings">
			{#each rows as { midi, index } (index)}
				<button
					type="button"
					aria-pressed={strings.includes(index)}
					aria-label={`String ${tuning.length - index}, ${midiLabel(midi)}`}
					onclick={() =>
						onstrings(
							strings.includes(index)
								? strings.filter((entry) => entry !== index)
								: [...strings, index].toSorted((a, b) => a - b)
						)}
				>
					{midiLabel(midi)}
				</button>
			{/each}
		</div>
		<div class="track" style:height={`${height}px`} bind:this={track}>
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
						y1={row * ROW + 22}
						y2={row * ROW + 22}
						stroke-width={1 + (row / Math.max(1, rows.length - 1)) * 2.4}
						vector-effect="non-scaling-stroke"
					/>
				{/each}
			</svg>
			{#each markers as fret (fret)}
				<span class="inlay" style:left={`${((fret - 0.5) / fretCount) * 100}%`}></span>
			{/each}
			<span class="shade" style:width={`${(frets[0] / fretCount) * 100}%`}></span>
			<span class="shade end" style:width={`${(1 - frets[1] / fretCount) * 100}%`}></span>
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
	<p>Drag either handle to set the frets. Turn strings on and off at the left.</p>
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
	.strings {
		flex: none;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	button {
		width: 48px;
		height: 44px;
		padding: 0;
		border: 1px solid var(--control);
		border-radius: 9px;
		background: var(--face);
		color: var(--ink);
		font: 600 0.9375rem/1.333 var(--sans);
		cursor: pointer;
	}
	button[aria-pressed='true'] {
		border-color: var(--ink);
		background: var(--ink);
		color: var(--paper);
	}
	.track {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		background: var(--black);
	}
	svg {
		display: block;
		width: 100%;
		height: 100%;
	}
	line {
		stroke: #ffffff;
	}
	.wire {
		stroke: var(--track);
		stroke-width: 1;
	}
	.off {
		stroke: var(--track);
	}
	.inlay {
		position: absolute;
		top: 50%;
		width: 8px;
		height: 8px;
		margin: -4px 0 0 -4px;
		border-radius: 50%;
		background: var(--track);
	}
	.shade {
		position: absolute;
		inset: 0 auto 0 0;
		background: rgb(7 8 8 / 0.7);
	}
	.shade.end {
		inset: 0 0 0 auto;
	}
	.handle {
		position: absolute;
		top: 0;
		width: 44px;
		height: 100%;
		margin-left: -22px;
		display: grid;
		place-items: center;
		touch-action: none;
		cursor: ew-resize;
	}
	.handle.front {
		z-index: 1;
	}
	.handle::before {
		content: '';
		grid-area: 1 / 1;
		width: 4px;
		height: 100%;
		background: #ffffff;
		box-shadow: 0 0 0 1px var(--black);
	}
	.handle span {
		grid-area: 1 / 1;
		z-index: 1;
		min-width: 30px;
		height: 34px;
		padding: 0 6px;
		border-radius: 9px;
		background: #ffffff;
		color: var(--black);
		box-shadow: 0 0 0 3px var(--black);
		font: 600 0.9375rem/34px var(--sans);
		text-align: center;
		user-select: none;
	}
	.handle:focus-visible {
		outline: none;
	}
	.handle:focus-visible span {
		box-shadow:
			0 0 0 3px var(--black),
			0 0 0 6px var(--dot);
	}
	p {
		margin: 0;
		color: var(--subtle);
	}
</style>
