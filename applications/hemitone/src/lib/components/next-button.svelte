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
	{label}<kbd class="key" aria-hidden="true">Enter</kbd>
</Button>

<style>
	kbd {
		margin-left: 10px;
	}
</style>
