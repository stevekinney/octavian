<script lang="ts">
	import { onMount, tick } from 'svelte';
	import type { GuitarBarre } from 'octavian';
	import { tuningSpelling } from '../fretboard.ts';
	import { midiLabel, spokenName } from '../music.ts';
	import StringTuner from './string-tuner.svelte';

	interface Props {
		tuning?: readonly number[];
		frets?: readonly (number | null)[];
		startingFret?: number;
		fretCount?: number;
		fingers?: readonly (number | null)[];
		barres?: readonly GuitarBarre[];
		/** Pitch class of the root, whose dots are coral and ringed. */
		root?: number;
		/** Counts strums. Each new number makes the strings ring again. */
		strum?: number;
		label?: string;
		onFretChange?: (stringIndex: number, fret: number | null) => void;
		onBarreChange?: (barre: GuitarBarre) => void;
		/** Makes the string names buttons that open a tuner under the neck. */
		onTuningChange?: (tuning: readonly number[]) => void;
		onStringPlay?: (midi: number) => void;
	}

	let {
		tuning = [40, 45, 50, 55, 59, 64],
		frets: fretsProp,
		startingFret = $bindable(1),
		fretCount = 5,
		fingers = [],
		barres = [],
		root,
		strum = 0,
		label = 'Chord diagram',
		onFretChange,
		onBarreChange,
		onTuningChange,
		onStringPlay
	}: Props = $props();
	const defaultFrets: readonly (number | null)[] = [null, 3, 2, 0, 1, 0];
	const standardTuning = [40, 45, 50, 55, 59, 64];
	let dragStart = $state<{ stringIndex: number; fret: number } | null>(null);
	let shiftStart = $state<{ stringIndex: number; fret: number } | null>(null);
	let suppressClick = $state(false);
	let mounted = $state(false);

	const width = 240;
	const left = 30;
	const right = 210;
	const top = 40;
	const bottom = 210;
	/** Names that are buttons sit under the drawing, not in it. */
	const height = $derived(onTuningChange ? 214 : 238);
	/** Counted from the top string, which stays put when lower ones come and go. */
	let picked = $state<number | null>(null);
	const names = $state<HTMLButtonElement[]>([]);
	const stringGap = $derived((right - left) / Math.max(1, tuning.length - 1));
	/** Seven and eight strings are close enough together that full-size dots would touch. */
	const dotScale = $derived(Math.min(1, stringGap / 32));
	const renderFretCount = $derived(
		Number.isInteger(fretCount) && fretCount >= 1 && fretCount <= 24
			? Math.min(fretCount, Math.max(0, 25 - startingFret))
			: 0
	);
	const fretGap = $derived((bottom - top) / Math.max(1, renderFretCount));
	const safeTuning = $derived(tuning.slice(0, 8));
	const frets = $derived(
		fretsProp ??
			(tuning.length === standardTuning.length &&
			tuning.every((midi, index) => midi === standardTuning[index])
				? defaultFrets
				: Array.from({ length: safeTuning.length }, () => null))
	);
	const safeFrets = $derived(frets.slice(0, safeTuning.length));
	const safeFingers = $derived(fingers.slice(0, safeTuning.length));
	const visibleEnd = $derived(startingFret + renderFretCount - 1);
	const fretLabels = $derived(
		Array.from({ length: renderFretCount }, (_, index) => startingFret + index)
	);
	const strings = $derived(Array.from({ length: safeTuning.length }, (_, index) => index));
	const fretCells = $derived(
		strings.flatMap((stringIndex) =>
			Array.from({ length: renderFretCount }, (_, index) => ({
				stringIndex,
				fret: startingFret + index
			}))
		)
	);

	const error = $derived.by(() => {
		if (tuning.length < 2 || tuning.length > 8) return 'Tuning must contain 2 to 8 strings.';
		if (safeTuning.some((midi) => !Number.isInteger(midi) || midi < 0 || midi > 127))
			return 'Tuning must contain MIDI values from 0 to 127.';
		if (!Number.isInteger(startingFret) || startingFret < 1 || startingFret > 24)
			return 'Starting fret must be an integer from 1 to 24.';
		if (!Number.isInteger(fretCount) || fretCount < 1 || fretCount > 24)
			return 'Fret count must be an integer from 1 to 24.';
		if (fretsProp !== undefined && frets.length !== tuning.length)
			return 'Frets must have one entry per tuning string.';
		if (frets.some((fret) => fret !== null && (!Number.isInteger(fret) || fret < 0 || fret > 24)))
			return 'Frets must be null or an integer from 0 to 24.';
		if (
			barres.some(
				(barre) =>
					barre.fromString < 0 ||
					barre.toString >= safeTuning.length ||
					barre.fromString > barre.toString ||
					barre.fret < 1
			)
		)
			return 'Barre string ranges or frets are invalid.';
		return null;
	});

	function x(stringIndex: number) {
		return left + stringIndex * stringGap;
	}
	function cellY(index: number) {
		return top + index * fretGap;
	}
	function valueAt(stringIndex: number) {
		return safeFrets[stringIndex] ?? null;
	}
	function isRoot(stringIndex: number) {
		return (safeTuning[stringIndex]! + (valueAt(stringIndex) ?? 0)) % 12 === root;
	}
	function isVisible(fret: number | null): fret is number {
		return fret !== null && fret >= startingFret && fret <= visibleEnd;
	}
	/** Strings get thicker toward the lowest one. */
	function stringWeight(stringIndex: number) {
		return 1 + (1 - stringIndex / Math.max(1, safeTuning.length - 1)) * 0.9;
	}
	/** The finger laying down a barre is written once, on the first string it stops. */
	function fingerAt(stringIndex: number) {
		return (
			safeFingers[stringIndex] ??
			barres.find(
				(barre) => barre.fromString === stringIndex && barre.fret === valueAt(stringIndex)
			)?.finger
		);
	}
	function tuningLabel(stringIndex: number) {
		return midiLabel(safeTuning[stringIndex]!, tuningSpelling(safeTuning));
	}
	const pickedIndex = $derived(
		picked === null || !onTuningChange ? -1 : safeTuning.length - picked
	);
	function pickString(stringIndex: number) {
		const number = safeTuning.length - stringIndex;
		picked = picked === number ? null : number;
		if (picked !== null) onStringPlay?.(safeTuning[stringIndex]!);
	}
	function retune(midi: number) {
		onTuningChange?.(safeTuning.with(pickedIndex, midi));
		onStringPlay?.(midi);
	}
	function stringState(stringIndex: number) {
		const value = valueAt(stringIndex);
		return value === null ? 'muted' : value === 0 ? 'open' : `fret ${value}`;
	}
	function activateCell(stringIndex: number, fret: number, event?: MouseEvent) {
		if (!event?.shiftKey) shiftStart = null;
		if (event?.shiftKey && onBarreChange) {
			if (!shiftStart) return (shiftStart = { stringIndex, fret });
			if (shiftStart.fret === fret && shiftStart.stringIndex !== stringIndex) {
				onBarreChange({
					finger: 1,
					fret,
					fromString: Math.min(shiftStart.stringIndex, stringIndex),
					toString: Math.max(shiftStart.stringIndex, stringIndex)
				});
				shiftStart = null;
			}
			return;
		}
		const current = valueAt(stringIndex);
		onFretChange?.(stringIndex, current === fret ? null : fret);
	}
	function beginDrag(event: PointerEvent, stringIndex: number, fret: number) {
		if (event.button !== 0) return;
		dragStart = { stringIndex, fret };
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
	}
	function endDrag(event: PointerEvent, stringIndex: number, fret: number) {
		suppressClick = true;
		if (event.shiftKey) {
			dragStart = null;
			suppressClick = false;
			return;
		}
		const diagram = (event.currentTarget as HTMLElement).closest('.diagram');
		const svg = diagram?.querySelector('svg');
		if (svg) {
			const rect = svg.getBoundingClientRect();
			const svgX = ((event.clientX - rect.left) / rect.width) * width;
			const svgY = ((event.clientY - rect.top) / rect.height) * height;
			if (svgX < left - stringGap / 2 || svgX > right + stringGap / 2) {
				dragStart = null;
				return;
			}
			stringIndex = Math.max(
				0,
				Math.min(safeTuning.length - 1, Math.round((svgX - left) / stringGap))
			);
			fret = startingFret + Math.floor((svgY - top) / fretGap);
			if (fret < startingFret || fret > visibleEnd) {
				dragStart = null;
				return;
			}
		}
		if (
			dragStart &&
			onBarreChange &&
			dragStart.fret === fret &&
			dragStart.stringIndex !== stringIndex
		) {
			onBarreChange({
				finger: 1,
				fret,
				fromString: Math.min(dragStart.stringIndex, stringIndex),
				toString: Math.max(dragStart.stringIndex, stringIndex)
			});
		} else if (dragStart) activateCell(stringIndex, fret);
		dragStart = null;
		(event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
	}
	function cancelDrag() {
		dragStart = null;
	}
	function toggleOpenMute(stringIndex: number) {
		const current = valueAt(stringIndex);
		onFretChange?.(stringIndex, current === null ? 0 : null);
	}
	onMount(() => {
		mounted = true;
	});
</script>

<div class="chord-chart" data-testid="chord-chart">
	{#if error}
		<p role="alert">{error}</p>
	{:else}
		<figure aria-label={label}>
			<div class="diagram">
				<svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
					{#each { length: renderFretCount + 1 }, index (index)}
						<line
							class={['wire', { nut: startingFret === 1 && index === 0 }]}
							x1={left}
							x2={right}
							y1={cellY(index)}
							y2={cellY(index)}
						/>
					{/each}
					{#each fretLabels as fret, index (fret)}
						<text class="faint" x={right + 20} y={cellY(index) + fretGap / 2}>{fret}</text>
					{/each}
					{#each barres.filter( (barre) => isVisible(barre.fret) ) as barre (`${barre.finger}-${barre.fret}-${barre.fromString}`)}
						<line
							class="barre"
							x1={x(barre.fromString)}
							x2={x(barre.toString)}
							y1={cellY(barre.fret - startingFret) + fretGap / 2}
							y2={cellY(barre.fret - startingFret) + fretGap / 2}
						/>
					{/each}
					{#key strum}
						{#each strings as stringIndex (stringIndex)}
							{const value = $derived(valueAt(stringIndex))}
							{const finger = $derived(fingerAt(stringIndex))}
							<g class={{ ringing: strum > 0 && value !== null }} style:--string={stringIndex}>
								<line
									class="string"
									x1={x(stringIndex)}
									x2={x(stringIndex)}
									y1={top}
									y2={bottom}
									stroke-width={stringWeight(stringIndex)}
								/>
								{#if value === 0}
									<circle class="open" cx={x(stringIndex)} cy={top - 20} r="5" />
								{:else if value === null}
									<path class="muted" d={`M${x(stringIndex) - 4.5} ${top - 24.5}l9 9m0-9l-9 9`} />
								{:else}
									<text class="faint" x={x(stringIndex)} y={top - 20}>{value}</text>
								{/if}
								{#if isVisible(value)}
									{const y = $derived(cellY(value - startingFret) + fretGap / 2)}
									<g class={['dot', { root: isRoot(stringIndex) }]}>
										<circle class="halo" cx={x(stringIndex)} cy={y} r={13 * dotScale} />
										<circle cx={x(stringIndex)} cy={y} r={10 * dotScale} />
										{#if finger != null}
											<text class="finger" x={x(stringIndex)} {y}>{finger}</text>
										{/if}
									</g>
								{/if}
							</g>
							{#if !onTuningChange}
								<text class="tuning" x={x(stringIndex)} y={bottom + 17}>
									{tuningLabel(stringIndex)}
								</text>
							{/if}
						{/each}
					{/key}
				</svg>
				{#if onFretChange}
					<div class="symbol-controls">
						{#each strings as stringIndex (stringIndex)}
							<button
								type="button"
								style={`left: ${(Math.max(0, x(stringIndex) - stringGap / 2) / width) * 100}%; width: ${((Math.min(width, x(stringIndex) + stringGap / 2) - Math.max(0, x(stringIndex) - stringGap / 2)) / width) * 100}%`}
								data-testid={`chord-string-toggle-${stringIndex}`}
								aria-label={`String ${safeTuning.length - stringIndex}: ${stringState(stringIndex)}`}
								aria-pressed={valueAt(stringIndex) === 0}
								disabled={!mounted}
								onclick={() => toggleOpenMute(stringIndex)}
							></button>
						{/each}
					</div>
				{/if}
				{#if onFretChange}
					<div class="cell-controls" aria-label="Edit frets">
						{#each fretCells as cell (cell.stringIndex + '-' + cell.fret)}
							<button
								type="button"
								style={`left: ${(Math.max(0, x(cell.stringIndex) - stringGap / 2) / width) * 100}%; width: ${((Math.min(width, x(cell.stringIndex) + stringGap / 2) - Math.max(0, x(cell.stringIndex) - stringGap / 2)) / width) * 100}%; top: ${(cellY(cell.fret - startingFret) / height) * 100}%; height: ${(fretGap / height) * 100}%`}
								aria-label={`String ${safeTuning.length - cell.stringIndex}, fret ${cell.fret}`}
								aria-pressed={valueAt(cell.stringIndex) === cell.fret}
								data-testid={`chord-cell-${cell.stringIndex}-${cell.fret}`}
								disabled={!mounted}
								onclick={(event) => {
									if (suppressClick) return (suppressClick = false);
									activateCell(cell.stringIndex, cell.fret, event);
								}}
								onpointerdown={(event) => beginDrag(event, cell.stringIndex, cell.fret)}
								onpointerup={(event) => endDrag(event, cell.stringIndex, cell.fret)}
								onpointercancel={cancelDrag}
								onkeydown={(event) => {
									if (event.key === 'Escape') {
										shiftStart = null;
										dragStart = null;
									}
								}}
							></button>
						{/each}
					</div>
				{/if}
			</div>
		</figure>
		{#if onTuningChange}
			<div
				class="names"
				role="group"
				aria-label="Tune a string"
				style:--gap={`${(stringGap / width) * 100}cqi`}
			>
				{#each strings as stringIndex (safeTuning.length - stringIndex)}
					{const number = $derived(safeTuning.length - stringIndex)}
					<button
						type="button"
						style:left={`${(x(stringIndex) / width) * 100}%`}
						aria-label={`Retune string ${number}, ${spokenName(tuningLabel(stringIndex))}`}
						aria-pressed={picked === number}
						disabled={!mounted}
						bind:this={names[stringIndex]}
						onclick={() => pickString(stringIndex)}
					>
						{tuningLabel(stringIndex)}
					</button>
				{/each}
			</div>
		{/if}
		{#if pickedIndex >= 0}
			<div class="under">
				<StringTuner
					tuning={safeTuning}
					index={pickedIndex}
					onchange={retune}
					onback={() => tick().then(() => names[pickedIndex]?.focus())}
				/>
			</div>
		{:else if onFretChange}
			<div class={{ under: onTuningChange }}>
				<div class="window" role="group" aria-label="Frets shown">
					<button
						type="button"
						aria-label="Show lower frets"
						disabled={!mounted || startingFret <= 1}
						onclick={() => (startingFret -= 1)}
					>
						−
					</button>
					<span aria-live="polite">Frets {startingFret} to {visibleEnd}</span>
					<button
						type="button"
						aria-label="Show higher frets"
						disabled={!mounted || visibleEnd >= 24}
						onclick={() => (startingFret += 1)}
					>
						+
					</button>
				</div>
				{#if onTuningChange}<p class="hint">Tap a string’s name to retune it.</p>{/if}
			</div>
		{/if}
	{/if}
</div>

<style>
	/* Drawn on a dark screen in both themes. */
	.chord-chart {
		max-width: 100%;
		color: #ffffff;
	}
	figure,
	p {
		margin: 0;
	}
	.diagram {
		position: relative;
	}
	svg {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
	}
	.string {
		stroke: #ffffff;
	}
	.wire {
		stroke: #7d8181;
		stroke-width: 0.8;
	}
	.nut {
		stroke: #ffffff;
		stroke-width: 4;
	}
	.barre {
		stroke: #7d8181;
		stroke-width: 13;
		stroke-linecap: round;
	}
	text {
		fill: #ffffff;
		font: 500 10px var(--sans);
		text-anchor: middle;
		dominant-baseline: central;
	}
	.faint {
		fill: #b4b6b6;
		font-weight: 400;
	}
	.open,
	.muted {
		fill: none;
		stroke: #ffffff;
		stroke-width: 1.6;
		stroke-linecap: round;
	}
	.halo {
		fill: var(--black);
	}
	.dot {
		fill: #ffffff;
	}
	.root {
		fill: var(--dot);
	}
	.root .halo {
		stroke: #ffffff;
		stroke-width: 1.4;
	}
	.finger {
		fill: var(--black);
		font-weight: 600;
	}
	.symbol-controls,
	.cell-controls {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.symbol-controls button,
	.cell-controls button {
		position: absolute;
		padding: 0;
		border: 0;
		border-radius: 6px;
		background: transparent;
		cursor: pointer;
		pointer-events: auto;
	}
	.symbol-controls button {
		top: 0;
		height: 16.4%;
	}
	.cell-controls button {
		touch-action: none;
	}
	.symbol-controls button:hover,
	.cell-controls button:hover {
		background: rgb(255 255 255 / 0.16);
	}
	.symbol-controls button:focus-visible,
	.cell-controls button:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: -2px;
	}
	.names {
		position: relative;
		height: 44px;
		container-type: inline-size;
	}
	.names button {
		position: absolute;
		top: 0;
		width: min(54px, var(--gap) - 3px);
		height: 44px;
		translate: -50% 0;
		padding: 0;
		border: 1px solid #7d8181;
		border-radius: 9px;
		background: var(--black);
		color: #ffffff;
		font: 600 min(0.9375rem, var(--gap) * 0.42) / 1.333 var(--sans);
		white-space: nowrap;
		cursor: pointer;
	}
	.names button:hover {
		border-color: #ffffff;
	}
	.names button[aria-pressed='true'] {
		border-color: #ffffff;
		background: #ffffff;
		color: var(--black);
	}
	.names button:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	/* The same height whether it holds the frets shown or a tuner, so nothing below moves. */
	.under {
		height: 124px;
		display: flex;
		flex-direction: column;
		justify-content: center;
	}
	.hint {
		min-height: 44px;
		display: grid;
		place-items: center;
		color: #b4b6b6;
		font-size: 0.9375rem;
	}
	.window {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 14px;
		color: #b4b6b6;
		font-size: 0.9375rem;
	}
	.window span {
		width: 116px;
		text-align: center;
	}
	.window button {
		width: 48px;
		height: 48px;
		padding: 0;
		border: 1px solid #7d8181;
		border-radius: 10px;
		background: transparent;
		color: #ffffff;
		font: 500 1.375rem/1 var(--sans);
		cursor: pointer;
	}
	.window button:hover:not(:disabled) {
		background: #232626;
	}
	.window button:disabled {
		color: #7d8181;
		cursor: default;
	}
	@media (prefers-reduced-motion: no-preference) {
		.ringing .string {
			animation: twang 0.8s calc(var(--string) * 45ms) ease-out;
		}
		.ringing .dot {
			transform-box: fill-box;
			transform-origin: center;
			animation: bump 0.3s calc(var(--string) * 45ms);
		}
	}
	@keyframes twang {
		0%,
		100% {
			translate: 0 0;
		}
		8% {
			translate: 1.6px 0;
		}
		20% {
			translate: -1.4px 0;
		}
		34% {
			translate: 1.1px 0;
		}
		48% {
			translate: -0.8px 0;
		}
		64% {
			translate: 0.5px 0;
		}
		80% {
			translate: -0.3px 0;
		}
	}
	@keyframes bump {
		40% {
			scale: 1.14;
		}
	}
</style>
