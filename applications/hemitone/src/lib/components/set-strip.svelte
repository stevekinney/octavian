<script lang="ts">
	interface Props {
		results: readonly boolean[];
		length: number;
		asking?: boolean;
		finished?: boolean;
	}
	let { results, length, asking = false, finished = false }: Props = $props();
	const right = $derived(results.filter(Boolean).length);
</script>

<span
	class="strip wide-only"
	role="img"
	aria-label={`${right} right, ${results.length - right} missed so far`}
>
	{#each { length }, index (index)}
		<span
			class={[
				'mark',
				{
					right: results[index] === true,
					missed: results[index] === false,
					now: asking && index === results.length,
					tap: finished
				}
			]}
			style:--delay={`${index * 0.03}s`}
		></span>
	{/each}
</span>

<style>
	.strip {
		display: flex;
		gap: 3px;
	}
	.mark {
		width: 8px;
		height: 20px;
		border: 1px solid var(--edge);
		border-radius: 3px;
		background: var(--muted);
	}
	.now {
		border-color: var(--control);
		background: var(--control);
	}
	.right {
		border-color: var(--ink);
		background: var(--ink);
	}
	.missed {
		border: 2px solid var(--ink);
		background: var(--face);
	}
	@media (prefers-reduced-motion: no-preference) {
		.tap {
			animation: tap 0.4s var(--delay) ease-out;
		}
	}
	@keyframes tap {
		0%,
		100% {
			translate: 0 0;
		}
		40% {
			translate: 0 -6px;
		}
	}
</style>
