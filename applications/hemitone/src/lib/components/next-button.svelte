<script lang="ts">
	import Button from '@lostgradient/cinder/button';

	interface Props {
		label: string;
		onclick: () => void;
		/** Milliseconds until it can take focus, for a button that is still turning into view. */
		focusAfter?: number;
	}
	let { label, onclick, focusAfter = 40 }: Props = $props();
</script>

<!-- A miss waits here, so focus arrives with it and Enter goes on. -->
<Button
	variant="primary"
	size="lg"
	class="squash next-button"
	{onclick}
	{@attach (node: HTMLElement) => {
		const timer = setTimeout(() => node.focus({ preventScroll: true }), focusAfter);
		return () => clearTimeout(timer);
	}}
>
	<span class="words">{label}</span>
	<svg class="arrow" width="22" height="22" viewBox="0 0 18 18" aria-hidden="true">
		<path
			d="M3 9h11.500M10 4l5 5-5 5"
			fill="none"
			stroke="currentColor"
			stroke-width="1.7"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	</svg><kbd class="key" aria-hidden="true">Enter</kbd>
</Button>

<style>
	/* Shown in place of the words where a drill has room only for a picture. */
	.arrow {
		display: none;
	}
	kbd {
		margin-left: 10px;
	}
</style>
