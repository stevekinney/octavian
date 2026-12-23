<script lang="ts">
	let { width = '38%' }: { width?: string } = $props();
</script>

<svg {width} viewBox="0 0 30 34" aria-hidden="true">
	<path
		d="M3 4.5v25a2 2 0 0 0 3 1.7l21-12.5a2 2 0 0 0 0-3.4L6 2.8a2 2 0 0 0-3 1.7z"
		fill="currentColor"
	/>
</svg>

<style>
	svg {
		margin-left: 8%;
		pointer-events: none;
	}
</style>
