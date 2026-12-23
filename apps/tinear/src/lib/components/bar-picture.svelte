<script lang="ts" module>
	const WIDTH = 460;
	const HEIGHT = 420;
	const MARGIN = 14;
	const BAR = (WIDTH - MARGIN * 2 - 110) / 12;

	/** Where a pitch class sits across the twelve bars. */
	export function barPosition(pitchClass: number): string {
		return `${(((MARGIN + pitchClass * (BAR + 10) + BAR / 2) / WIDTH) * 100).toFixed(2)}%`;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import Vibraphone from './vibraphone.svelte';
	let { children }: { children: Snippet } = $props();
</script>

<!-- One octave of bars beside an answer. Whatever lands on them is placed by `barPosition`. -->
<div class="side wide-only">
	<div class="picture">
		<Vibraphone width={WIDTH} height={HEIGHT} bars={12} margin={MARGIN} />
		{@render children()}
	</div>
</div>

<style>
	.side {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		align-self: center;
	}
	.picture {
		position: relative;
		max-width: 400px;
		margin: 0 auto;
		aspect-ratio: 460 / 420;
	}
</style>
