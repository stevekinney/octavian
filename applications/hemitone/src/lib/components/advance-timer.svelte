<script lang="ts">
	let { milliseconds }: { milliseconds: number } = $props();
</script>

<!-- How long until a right answer moves on. -->
<span class="track" aria-hidden="true">
	<span class="fill" style:--duration={`${milliseconds}ms`}></span>
</span>

<style>
	.track {
		position: absolute;
		left: var(--inset, 20px);
		right: var(--inset, 20px);
		bottom: 14px;
		height: 3px;
		border-radius: 2px;
		background: var(--track);
		overflow: hidden;
	}
	.fill {
		display: block;
		height: 100%;
		background: #ffffff;
		transform-origin: left;
	}
	@media (prefers-reduced-motion: no-preference) {
		.fill {
			animation: fill var(--duration) linear;
		}
	}
	@keyframes fill {
		from {
			transform: scaleX(0);
		}
	}
</style>
