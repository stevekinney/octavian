<script lang="ts">
	let { kind, size = 12 }: { kind: 'check' | 'cross'; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
	<path
		d={kind === 'check' ? 'M2.2 6.4l2.6 2.6 5-5.6' : 'M2.6 2.6l6.8 6.8M9.4 2.6l-6.8 6.8'}
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>

<style>
	svg {
		flex: none;
	}
</style>
