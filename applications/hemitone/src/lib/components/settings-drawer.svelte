<script lang="ts">
	import type { Snippet } from 'svelte';
	import Button from '@lostgradient/cinder/button';
	import Drawer from '@lostgradient/cinder/drawer';
	import { shortScreen, uprightPhone } from '../phone-layout.svelte.ts';

	interface Props {
		open: boolean;
		note: string;
		title?: string;
		triggerRef: HTMLElement | null;
		size?: 'md' | 'lg';
		children: Snippet;
	}
	let {
		open = $bindable(),
		note,
		title = 'Practice settings',
		triggerRef,
		size = 'md',
		children: fields
	}: Props = $props();
	const placement = $derived(uprightPhone.current || shortScreen.current ? 'bottom' : 'right');
</script>

<!-- On a phone it is a sheet, only as tall as its settings. -->
<Drawer
	bind:open
	dragHandleVisible={false}
	{size}
	{placement}
	{triggerRef}
	{title}
	closeIconLabel="Close settings"
>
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
	/* One line beside the button on the narrowest phones. */
	@media (max-width: 350px) {
		.fields {
			gap: 14px;
		}
		.footer {
			gap: 8px;
			font-size: 0.8125rem;
		}
	}
	/* Sideways on a phone the sheet is wide and short, so the settings go two to a row. */
	@media (max-height: 560px) and (orientation: landscape) {
		.fields {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			align-items: start;
			gap: 10px 32px;
		}
		.fields > :global(.whole-row) {
			grid-column: 1 / -1;
		}
	}
</style>
