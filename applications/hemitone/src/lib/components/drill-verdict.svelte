<script lang="ts">
	import MarkIcon from './mark-icon.svelte';
	let { correct }: { correct: boolean } = $props();
</script>

<div class="verdict">
	<span class={['badge', { correct }]}>
		<MarkIcon kind={correct ? 'check' : 'cross'} size={correct ? 14 : 12} />
	</span>
	{correct ? 'Correct' : 'Not quite'}
</div>

<style>
	.verdict {
		display: flex;
		align-items: center;
		gap: 10px;
		white-space: nowrap;
		font: 600 1.125rem/1.333 var(--sans);
	}
	.badge {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		box-shadow: inset 0 0 0 1.5px var(--ink);
	}
	.badge.correct {
		background: var(--ink);
		color: var(--paper);
	}
</style>
