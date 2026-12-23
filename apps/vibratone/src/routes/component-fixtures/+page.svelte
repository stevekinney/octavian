<script lang="ts">
	// Development-only page that mounts one component for the `*.dev.e2e.ts` specs that need a
	// real browser layout. The specs drive it through `window.vibratoneFixture`.
	import { onMount, type Component } from 'svelte';
	import ChordChart from '../../lib/components/chord-chart.svelte';
	import Fretboard from '../../lib/components/fretboard.svelte';
	import MusicNotation from '../../lib/components/music-notation.svelte';

	const components = {
		'chord-chart': ChordChart,
		fretboard: Fretboard,
		'music-notation': MusicNotation
	} as Record<string, Component<Record<string, unknown>>>;

	let name = $state<string | null>(null);
	let properties = $state<Record<string, unknown>>({});
	let width = $state<string | undefined>(undefined);
	const Selected = $derived(name ? components[name] : undefined);

	onMount(() => {
		const calls: Record<string, unknown[][]> = {};
		const recorders = (callbacks: readonly string[]) =>
			Object.fromEntries(
				callbacks.map((callback) => {
					calls[callback] = [];
					return [callback, (...values: unknown[]) => calls[callback]!.push(values)];
				})
			);
		let recorded: Record<string, unknown> = {};
		Object.assign(window, {
			vibratoneFixture: {
				calls,
				mount(component: string, next: Record<string, unknown>, callbacks: string[] = []) {
					if (!(component in components)) throw new Error(`Unknown fixture ${component}`);
					recorded = recorders(callbacks);
					name = component;
					properties = { ...next, ...recorded };
				},
				update(next: Record<string, unknown>) {
					properties = { ...properties, ...next, ...recorded };
				},
				setWidth(next: string | undefined) {
					width = next;
				}
			}
		});
	});
</script>

<div data-testid="fixture" style:width>
	{#if Selected}
		<Selected {...properties} />
	{/if}
</div>
