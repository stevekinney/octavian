<script lang="ts">
	import { letterStep, signatureSteps, type StaffClef } from '../staff.ts';
	import { STAFF_GLYPHS } from '../staff-glyphs.ts';

	interface Props {
		clef: StaffClef;
		/** Sharps when positive, flats when negative. */
		count: number;
		label: string;
		/** Letter to mark with the dot, for a staff that shows its answer. */
		tonic?: string | null;
	}
	let { clef, count, label, tonic = null }: Props = $props();

	const WIDTH = 520;
	const HEIGHT = 230;
	const TOP = 66;
	const SPACE = 24;
	/** Glyph outlines are drawn at 1000 units to four spaces. */
	const SCALE = (SPACE * 4) / 1000;
	const CLEFS = {
		treble: { path: STAFF_GLYPHS.trebleClef, line: 3 },
		bass: { path: STAFF_GLYPHS.bassClef, line: 1 },
		alto: { path: STAFF_GLYPHS.cClef, line: 2 },
		tenor: { path: STAFF_GLYPHS.cClef, line: 1 }
	};
	const accidental = $derived(count < 0 ? STAFF_GLYPHS.flat : STAFF_GLYPHS.sharp);
	const y = (step: number) => TOP + (step * SPACE) / 2;
</script>

<svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}>
	{#each { length: 5 }, line (line)}
		<line x2={WIDTH} y1={TOP + line * SPACE} y2={TOP + line * SPACE} />
	{/each}
	<path
		d={CLEFS[clef].path}
		transform={`translate(14 ${TOP + CLEFS[clef].line * SPACE}) scale(${SCALE} ${-SCALE})`}
	/>
	{#each signatureSteps(clef, count) as step, index (index)}
		<path
			d={accidental}
			transform={`translate(${104 + index * (count < 0 ? 27 : 30)} ${y(step)}) scale(${SCALE} ${-SCALE})`}
		/>
	{/each}
	{#if tonic}
		<circle class="land" style:--index={3} cx="400" cy={y(letterStep(clef, tonic))} r="13" />
	{/if}
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		height: auto;
	}
	line {
		stroke: currentColor;
		stroke-width: 2;
	}
	path {
		fill: currentColor;
	}
	circle {
		fill: var(--dot);
	}
</style>
