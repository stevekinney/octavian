<script lang="ts">
	import type { Snippet } from 'svelte';
	import Button from '@lostgradient/cinder/button';
	import Drawer from '@lostgradient/cinder/drawer';

	interface Props {
		open: boolean;
		note: string;
		triggerRef: HTMLElement | null;
		size?: 'md' | 'lg';
		children: Snippet;
	}
	let { open = $bindable(), note, triggerRef, size = 'md', children: fields }: Props = $props();
</script>

<Drawer bind:open {size} {triggerRef} title="Practice settings" closeIconLabel="Close settings">
	<div class="fields">{@render fields()}</div>
	{#snippet footer()}
		<div class="footer">
			<span role="status">{note}</span>
			<Button variant="primary" size="lg" onclick={() => (open = false)}>Done</Button>
		</div>
	{/snippet}
</Drawer>

<style>
	.fields {
		display: flex;
		flex-direction: column;
		gap: 24px;
	}
	.footer {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		color: var(--subtle);
	}
</style>
