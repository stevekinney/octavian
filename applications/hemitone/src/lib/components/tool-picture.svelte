<script lang="ts" module>
	export type Tool = 'ear' | 'chord' | 'key' | 'fretboard' | 'finder';
</script>

<script lang="ts">
	import ChordChart from './chord-chart.svelte';
	import SignatureStaff from './signature-staff.svelte';
	import Vibraphone from './vibraphone.svelte';

	let { tool }: { tool: Tool } = $props();

	const SIZE = { width: 1200, height: 480 };
	const MARGIN = -40;
	const BARS = { ear: 12, chord: 7 };
	/** The bar under the dot. */
	const DOTS = { ear: 6, chord: 3 };
	const MALLETS = {
		ear: [],
		chord: [
			{ bar: 2, y: 40, from: [250, 620] },
			{ bar: 4, y: -40, from: [950, 620] }
		] as const
	};
	/** The space between bars is ten wide, as `Vibraphone` draws it. */
	function middleOf(picture: 'ear' | 'chord', bar: number) {
		const width = (SIZE.width - MARGIN * 2 + 10) / BARS[picture];
		return MARGIN + bar * width + (width - 10) / 2;
	}
</script>

<!-- What a tool looks like, with one coral dot for the note. Its link says the rest. -->
<span class="screen picture" aria-hidden="true" inert>
	{#if tool === 'ear' || tool === 'chord'}
		<Vibraphone {...SIZE} bars={BARS[tool]} margin={MARGIN} mallets={MALLETS[tool]} cover />
		<!-- Drawn over the picture, in the same box, so the dot stays on its bar however it crops. -->
		<svg viewBox={`0 0 ${SIZE.width} ${SIZE.height}`} preserveAspectRatio="xMidYMid slice">
			<circle cx={middleOf(tool, DOTS[tool])} cy={SIZE.height / 2} r="62" fill="var(--black)" />
			<circle cx={middleOf(tool, DOTS[tool])} cy={SIZE.height / 2} r="50" fill="var(--dot)" />
		</svg>
	{:else if tool === 'key'}
		<span class="staff"><SignatureStaff clef="treble" count={4} tonic="E" label="" /></span>
	{:else if tool === 'fretboard'}
		<svg viewBox="0 0 390 220" preserveAspectRatio="xMidYMid slice">
			{#each [60, 140, 220, 300, 380] as x (x)}
				<path class="fret" d={`M${x} 35V185`} />
			{/each}
			{#each { length: 6 }, string (string)}
				<path
					d={`M-400 ${35 + string * 30}H800`}
					stroke="currentColor"
					stroke-width={1.2 + string * 0.45}
				/>
			{/each}
			<circle cx="180" cy="95" r="19" fill="var(--black)" />
			<circle cx="180" cy="95" r="15" fill="var(--dot)" />
		</svg>
	{:else}
		<span class="chart">
			<!-- D major, whose only fretted root is the one coral dot. -->
			<ChordChart
				root={2}
				frets={[null, null, 0, 2, 3, 2]}
				fretCount={4}
				fingers={[null, null, null, 1, 3, 2]}
				label=""
			/>
		</span>
	{/if}
</span>

<style>
	.picture {
		height: clamp(168px, 19vw, 240px);
		display: grid;
		place-items: center;
	}
	.picture > :global(svg) {
		grid-area: 1 / 1;
		width: 100%;
		height: 100%;
		min-height: 0;
	}
	.staff {
		width: min(84%, 380px);
	}
	/* The chart is 240 by 238, so its width sets a height that fits the picture. */
	.chart {
		width: min(82%, clamp(148px, 17.5vw, 224px));
	}
	/* Beside its words on a phone. */
	@media (max-width: 600px) {
		.picture {
			height: 128px;
		}
		.chart {
			width: 112px;
		}
		/* Too small to read here. */
		.chart :global(text) {
			display: none;
		}
	}
	.fret {
		stroke: var(--track);
		stroke-width: 1;
	}
</style>
