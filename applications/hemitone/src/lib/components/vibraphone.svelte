<script lang="ts">
	interface Props {
		width: number;
		height: number;
		bars: number;
		/** Space left and right of the bars. */
		margin?: number;
		/** Mallets on the bars: bar index, height from the middle, and where the stick comes from. */
		mallets?: readonly { bar: number; y?: number; from: readonly [number, number] }[];
		/** Fill the box and crop, rather than keep every bar in view. */
		cover?: boolean;
		class?: string;
	}
	let {
		width,
		height,
		bars,
		margin = 14,
		mallets = [],
		cover = false,
		class: className
	}: Props = $props();
	const id = $props.id();
	const GAP = 10;
	const middle = $derived(height / 2);
	const barWidth = $derived((width - margin * 2 - GAP * (bars - 1)) / bars);
	const shapes = $derived(
		Array.from({ length: bars }, (_, index) => {
			const length = height * (0.86 - (0.34 * index) / (bars - 1));
			const shade = Math.round(118 + 137 * Math.min(1, (index / (bars - 1)) * 1.15));
			return {
				x: margin + index * (barWidth + GAP),
				y: middle - length / 2,
				length,
				fill: `rgb(${shade} ${shade} ${shade})`
			};
		})
	);
	const heads = $derived(
		mallets.map(({ bar, y = 0, from }) => ({
			x: margin + bar * (barWidth + GAP) + barWidth / 2,
			y: middle + y,
			from
		}))
	);
</script>

{#snippet drawing(stencil: boolean)}
	{#each shapes as bar (bar.x)}
		<rect
			x={bar.x}
			y={bar.y}
			width={barWidth}
			height={bar.length}
			rx={barWidth < 26 ? 4 : 7}
			fill={stencil ? '#fff' : bar.fill}
		/>
		{#if barWidth >= 26}
			<circle cx={bar.x + barWidth / 2} cy={bar.y + 18} r="7" fill="#000" />
			<circle cx={bar.x + barWidth / 2} cy={bar.y + bar.length - 18} r="7" fill="#000" />
		{/if}
	{/each}
	{#each heads as head (head.x)}
		{const stick = $derived(`M${head.x} ${head.y}L${head.from[0]} ${head.from[1]}`)}
		<path d={stick} stroke="#000" stroke-width="19" />
		<path d={stick} stroke="#fff" stroke-width="7" />
		<circle cx={head.x} cy={head.y} r="55" fill="#000" />
		<circle cx={head.x} cy={head.y} r="46" fill={stencil ? '#fff' : '#ddd'} />
	{/each}
{/snippet}

<!-- A vibraphone from above, drawn as a television picture: scan lines over the whole drawing, with
     a blue copy and a red one showing at its edges. -->
<svg
	viewBox={`0 0 ${width} ${height}`}
	preserveAspectRatio={cover ? 'xMidYMid slice' : undefined}
	class={className}
	aria-hidden="true"
>
	<defs>
		<pattern id={`${id}-lines`} width="8" height="8" patternUnits="userSpaceOnUse">
			<rect width="8" height="5" fill="#fff" />
		</pattern>
		<mask id={`${id}-scan`} maskUnits="userSpaceOnUse" x="-20" y="0" width={width + 40} {height}>
			<rect x="-20" width={width + 40} {height} fill={`url(#${id}-lines)`} />
		</mask>
		<mask id={`${id}-stencil`} maskUnits="userSpaceOnUse" x="-20" y="0" width={width + 40} {height}>
			{@render drawing(true)}
		</mask>
	</defs>
	<g mask={`url(#${id}-scan)`}>
		<g transform="translate(-4 0)">
			<rect x="-20" width={width + 40} {height} fill="#2b50ff" mask={`url(#${id}-stencil)`} />
		</g>
		<g transform="translate(4 0)">
			<rect x="-20" width={width + 40} {height} fill="#e8431f" mask={`url(#${id}-stencil)`} />
		</g>
		<g mask={`url(#${id}-stencil)`}>{@render drawing(false)}</g>
	</g>
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
