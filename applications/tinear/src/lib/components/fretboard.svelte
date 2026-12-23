<script lang="ts" module>
	/** The note asked, a guess that missed it, or another place the same note is. */
	export type FretMark = {
		readonly stringIndex: number;
		readonly fret: number;
		readonly kind: 'note' | 'guess' | 'place';
	};
	/** The part of the neck in play. The rest is dimmed. */
	export type FretRange = {
		readonly frets: readonly [number, number];
		readonly strings: readonly number[];
	};
</script>

<script lang="ts">
	import type { FretCount, FretPosition } from '../fretboard.ts';
	import { formatPitch } from '../music.ts';
	import MarkIcon from './mark-icon.svelte';

	interface Props {
		tuning?: readonly number[];
		fretCount?: FretCount;
		marks?: readonly FretMark[];
		range?: FretRange;
		disabled?: boolean;
		orientation?: 'auto' | 'horizontal' | 'vertical';
		onselect?: (position: FretPosition) => void;
	}
	let {
		tuning = [40, 45, 50, 55, 59, 64],
		fretCount = 22,
		marks = [],
		range,
		disabled = false,
		orientation = 'auto',
		onselect
	}: Props = $props();
	const id = $props.id();
	const DESCRIPTIONS = {
		note: 'The note',
		guess: 'Your guess',
		place: 'The same note'
	} as const;
	let narrow = $state(false);
	let scrollContainer: HTMLDivElement | undefined;
	let active = $state({ stringIndex: 0, fret: 0 });
	const vertical = $derived(orientation === 'vertical' || (orientation === 'auto' && narrow));
	const focusPosition = $derived({
		stringIndex: Math.min(active.stringIndex, tuning.length - 1),
		fret: Math.min(active.fret, fretCount)
	});
	const frets = $derived(Array.from({ length: fretCount + 1 }, (_, fret) => fret));
	const strings = $derived(
		Array.from({ length: tuning.length }, (_, index) =>
			vertical ? index : tuning.length - 1 - index
		)
	);
	const rows = $derived(vertical ? frets : strings);
	const columns = $derived(vertical ? strings : frets);
	/** On a phone, an answer closes the neck up until every mark is on screen. */
	const compared = $derived.by(() => {
		if (!vertical || !marks.some((mark) => mark.kind !== 'note')) return null;
		const marked = marks.map((mark) => mark.fret);
		const first = Math.min(...marked);
		const count = Math.max(...marked) - first + 1;
		return { first, count, row: Math.max(26, Math.min(44, Math.floor(290 / count))) };
	});
	const markerFrets = new Set([3, 5, 7, 9, 12, 15, 17, 19, 21, 24]);

	function noteName(midi: number) {
		return formatPitch({ pc: midi % 12, octave: Math.floor(midi / 12) - 1 }, 'sharp');
	}
	function isTabStop({ stringIndex, fret }: FretPosition): boolean {
		return focusPosition.stringIndex === stringIndex && focusPosition.fret === fret;
	}
	function markAt({ stringIndex, fret }: FretPosition): FretMark | undefined {
		return marks.find((mark) => mark.stringIndex === stringIndex && mark.fret === fret);
	}
	function fretInRange(fret: number): boolean {
		return !range || (fret >= range.frets[0] && fret <= range.frets[1]);
	}
	function inRange({ stringIndex, fret }: FretPosition): boolean {
		return (
			!range ||
			(fret >= range.frets[0] && fret <= range.frets[1] && range.strings.includes(stringIndex))
		);
	}
	/** Strings get thicker toward the lowest one. */
	function stringWeight(stringIndex: number): string {
		const height = (tuning.length - 1 - stringIndex) / Math.max(1, tuning.length - 1);
		return `${(1.5 + 3 * height ** 1.3).toFixed(1)}px`;
	}
	function position(row: number, column: number): FretPosition {
		const stringIndex = vertical ? column : row;
		const fret = vertical ? row : column;
		return { stringIndex, fret, midi: tuning[stringIndex] + fret };
	}
	function revealPosition(node: HTMLElement) {
		if (!scrollContainer) return;
		const viewport = scrollContainer.getBoundingClientRect();
		const cell = node.getBoundingClientRect();
		const headerHeight =
			scrollContainer.querySelector('.axis-header')?.getBoundingClientRect().height ?? 0;
		const labelWidth =
			scrollContainer.querySelector('.axis-label')?.getBoundingClientRect().width ?? 0;
		const outsideX = cell.left < viewport.left + labelWidth || cell.right > viewport.right - 1;
		const outsideY = cell.top < viewport.top + headerHeight || cell.bottom > viewport.bottom - 1;
		if (!outsideX && !outsideY) return;
		const left = outsideX
			? scrollContainer.scrollLeft +
				cell.left -
				viewport.left +
				cell.width / 2 -
				(labelWidth + (scrollContainer.clientWidth - labelWidth) / 2)
			: scrollContainer.scrollLeft;
		const top = outsideY
			? scrollContainer.scrollTop +
				cell.top -
				viewport.top +
				cell.height / 2 -
				(headerHeight + (scrollContainer.clientHeight - headerHeight) / 2)
			: scrollContainer.scrollTop;
		scrollContainer.scrollTo({
			left: Math.max(0, left),
			top: Math.max(0, top),
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
		});
	}
	function move(stringIndex: number, fret: number) {
		active = {
			stringIndex: Math.max(0, Math.min(tuning.length - 1, stringIndex)),
			fret: Math.max(0, Math.min(fretCount, fret))
		};
		const destination = { ...active };
		queueMicrotask(() => {
			const node = scrollContainer?.querySelector<HTMLElement>(
				`[data-position="${destination.stringIndex}-${destination.fret}"]`
			);
			if (node) {
				node.focus({ preventScroll: true });
				revealPosition(node);
			}
		});
	}
	function handleKeydown(event: KeyboardEvent, current: FretPosition) {
		const { stringIndex, fret } = current;
		if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key))
			return;
		event.preventDefault();
		if (event.key === 'Home') return move(stringIndex, 0);
		if (event.key === 'End') return move(stringIndex, fretCount);
		const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
		const alongFrets = vertical
			? event.key === 'ArrowUp' || event.key === 'ArrowDown'
			: event.key === 'ArrowLeft' || event.key === 'ArrowRight';
		move(
			stringIndex + (alongFrets ? 0 : vertical ? direction : -direction),
			fret + (alongFrets ? direction : 0)
		);
	}
	function revealCompared() {
		if (!scrollContainer || !compared) return;
		const { first, count, row } = compared;
		const header =
			scrollContainer.querySelector('.axis-header')?.getBoundingClientRect().height ?? 0;
		const spare = scrollContainer.clientHeight - header - count * row;
		scrollContainer.scrollTo({ top: Math.max(0, first * row - Math.max(0, spare) / 2) });
	}
	$effect(revealCompared);
	const revealTarget = $derived.by(() => {
		if (compared) return () => {};
		const target =
			marks.find((mark) => mark.kind === 'note') ?? marks.find((mark) => mark.kind === 'guess');
		return (node: HTMLElement) => {
			let disposed = false;
			if (target && node.dataset.position === `${target.stringIndex}-${target.fret}`)
				queueMicrotask(() => {
					if (!disposed) revealPosition(node);
				});
			return () => {
				disposed = true;
			};
		};
	});
	function captureContainer(node: HTMLDivElement) {
		scrollContainer = node;
		let pendingFrame = 0;
		const observer = new ResizeObserver(() => {
			cancelAnimationFrame(pendingFrame);
			pendingFrame = requestAnimationFrame(() => {
				narrow = node.clientWidth < 520;
				if (compared) return revealCompared();
				const target =
					node.querySelector<HTMLElement>('[data-mark="note"]') ??
					node.querySelector<HTMLElement>('[data-mark="guess"]');
				if (target) revealPosition(target);
			});
		});
		observer.observe(node);
		return () => {
			observer.disconnect();
			cancelAnimationFrame(pendingFrame);
			if (scrollContainer === node) scrollContainer = undefined;
		};
	}
</script>

<div class={['fretboard-shell', { vertical }]} data-testid="fretboard">
	{#each Object.entries(DESCRIPTIONS) as [kind, description] (kind)}
		<span id={`${id}-${kind}`} class="cinder-sr-only">{description}</span>
	{/each}
	<div
		class="fretboard-scroll"
		style:--row={compared && `${compared.row}px`}
		style:--mark={compared && compared.row < 40 ? `${compared.row - 4}px` : null}
		style:--window={compared && `${compared.count * compared.row + 48}px`}
		{@attach captureContainer}
	>
		<div
			class="fretboard"
			role="grid"
			aria-label="Guitar fretboard"
			data-orientation={vertical ? 'vertical' : 'horizontal'}
			style={`--columns: ${columns.length}; --strings: ${tuning.length}; --frets: ${frets.length}`}
		>
			<div class="axis-header" role="row">
				<div class="corner" aria-hidden="true"></div>
				{#each columns as column (column)}<div
						class={['column-label', { name: vertical, dim: !vertical && !fretInRange(column) }]}
						role="columnheader"
					>
						{vertical ? noteName(tuning[column]) : column}
					</div>{/each}
			</div>
			<div class="inlays" aria-hidden="true">
				{#each frets.filter((fret) => markerFrets.has(fret)) as fret (fret)}
					<div
						class={['inlay', { double: fret === 12 || fret === 24, outside: !fretInRange(fret) }]}
						style={`--fret: ${fret}`}
					>
						<span></span>{#if fret === 12 || fret === 24}<span></span>{/if}
					</div>
				{/each}
			</div>
			{#each rows as row (row)}
				<div class="board-row" role="row">
					<div
						class={['axis-label', { name: !vertical, dim: vertical && !fretInRange(row) }]}
						role="rowheader"
						aria-label={vertical
							? `Fret ${row}`
							: `String ${tuning.length - row}, ${noteName(tuning[row])}`}
					>
						{vertical ? row : noteName(tuning[row])}
					</div>
					{#each columns as column (column)}
						{const current = $derived(position(row, column))}
						{const mark = $derived(markAt(current))}
						<button
							type="button"
							role="gridcell"
							class={['fret', { nut: current.fret === 0, outside: !inRange(current) }]}
							style:--weight={stringWeight(current.stringIndex)}
							data-position={`${current.stringIndex}-${current.fret}`}
							data-mark={mark?.kind}
							tabindex={isTabStop(current) ? 0 : -1}
							aria-disabled={disabled}
							aria-describedby={mark ? `${id}-${mark.kind}` : undefined}
							aria-label={`String ${tuning.length - current.stringIndex} fret ${current.fret}`}
							onclick={() => {
								active = current;
								if (!disabled) onselect?.(current);
							}}
							onkeydown={(event) => handleKeydown(event, current)}
							{@attach revealTarget}
						>
							{#if mark}
								<span class={['mark land', mark.kind]} style:--index={marks.indexOf(mark)}>
									{#if mark.kind === 'guess'}<MarkIcon kind="cross" size={14} />{/if}
								</span>
							{/if}
						</button>
					{/each}
				</div>
			{/each}
		</div>
	</div>
</div>

<style>
	/* Always black: strings are white, frets are gray, and whatever is marked is the brightest
	   thing on the neck. */
	.fretboard-shell {
		--label: 48px;
		--cell: 36px;
		--row: 46px;
		--header: 34px;
		--mark: 34px;
		background: var(--black);
		color: #ffffff;
	}
	.fretboard-scroll {
		overflow: auto;
		overscroll-behavior: contain;
	}
	.fretboard {
		position: relative;
		min-width: max-content;
		padding-bottom: 8px;
	}
	.axis-header,
	.board-row {
		display: grid;
		grid-template-columns: var(--label) repeat(var(--columns), minmax(var(--cell), 1fr));
	}
	.axis-header {
		position: sticky;
		top: 0;
		z-index: 4;
		height: var(--header);
		background: var(--black);
	}
	.corner,
	.axis-label {
		position: sticky;
		left: 0;
		z-index: 3;
		background: var(--black);
	}
	.column-label,
	.axis-label {
		display: flex;
		align-items: center;
		justify-content: center;
		color: #b4b6b6;
		font-size: 0.9375rem;
		font-variant-numeric: tabular-nums;
	}
	.dim {
		color: #7d8181;
	}
	.name {
		color: #ffffff;
		font-weight: 500;
	}
	.board-row {
		height: var(--row);
	}
	.fret {
		position: relative;
		z-index: 1;
		min-width: var(--cell);
		height: var(--row);
		padding: 0;
		border: 0;
		border-right: 1.5px solid var(--track);
		background: transparent;
		color: inherit;
		display: grid;
		place-items: center;
		cursor: pointer;
	}
	/* The string. It runs a little past the cell so the fret wire never breaks it. */
	.fret::before {
		content: '';
		position: absolute;
		top: calc(50% - var(--weight) / 2);
		left: 0;
		right: -2px;
		height: var(--weight);
		background: #ffffff;
	}
	.fret.nut {
		border-right: 6px solid #ffffff;
	}
	.fret.outside {
		opacity: 0.28;
	}
	.fret:hover:not([aria-disabled='true'], .outside)::after {
		content: '';
		position: absolute;
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: #ffffff;
		box-shadow: 0 0 0 4px var(--black);
	}
	.fret[data-mark]:hover::after {
		content: none !important;
	}
	.fret[aria-disabled='true'] {
		cursor: default;
	}
	.fret:focus-visible {
		z-index: 2;
		outline: 3px solid #ffffff;
		outline-offset: -3px;
	}
	.mark {
		position: relative;
		z-index: 1;
		width: var(--mark);
		height: var(--mark);
		border-radius: 50%;
		display: grid;
		place-items: center;
		box-shadow: 0 0 0 5px var(--black);
	}
	.note {
		background: var(--dot);
	}
	.place {
		width: calc(var(--mark) * 0.77);
		height: calc(var(--mark) * 0.77);
		background: var(--dot);
	}
	.guess {
		background: var(--black);
		box-shadow:
			0 0 0 5px var(--black),
			inset 0 0 0 2px #ffffff;
	}
	.inlays {
		position: absolute;
		top: var(--header);
		left: var(--label);
		right: 0;
		bottom: 8px;
		display: grid;
		grid-template-columns: repeat(var(--frets), minmax(var(--cell), 1fr));
		pointer-events: none;
	}
	.inlay {
		grid-column: calc(var(--fret) + 1);
		grid-row: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
	}
	.inlay.outside {
		opacity: 0.4;
	}
	.inlay.double {
		justify-content: space-evenly;
	}
	.inlay span {
		width: 10px;
		height: 18px;
		border-radius: 5px;
		background: var(--track);
	}
	.vertical {
		--label: 36px;
		--cell: 40px;
		--row: 44px;
		--header: 36px;
		--mark: 32px;
	}
	.vertical .fretboard-scroll {
		/* Seven frets and part of the next, so it shows that the neck goes on. */
		max-height: max(min(42svh, 326px), var(--window, 0px));
	}
	.vertical .fretboard {
		min-width: calc(var(--label) + var(--strings) * var(--cell));
	}
	.vertical .fret {
		border-right: 0;
		border-bottom: 1.5px solid var(--track);
	}
	.vertical .fret::before {
		inset: 0 auto -2px calc(50% - var(--weight) / 2);
		width: var(--weight);
		height: auto;
	}
	.vertical .fret.nut {
		border-bottom: 6px solid #ffffff;
	}
	.vertical .inlays {
		grid-template-columns: 1fr;
		grid-template-rows: repeat(var(--frets), var(--row));
	}
	.vertical .inlay {
		grid-column: 1;
		grid-row: calc(var(--fret) + 1);
		flex-direction: row;
	}
	.vertical .inlay span {
		width: 18px;
		height: 10px;
	}
</style>
