<script lang="ts">
	import PlayButton from './play-button.svelte';

	interface Props {
		name: string;
		caption: string;
		tone: 'note' | 'guess';
		playLabel: string;
		onplay: () => void;
		/** Largest type size in pixels; long names pass a smaller one. */
		size?: number;
	}
	let { name, caption, tone, playLabel, onplay, size = 84 }: Props = $props();
</script>

<div class="heard" style:--name-size={`${size}px`}>
	<PlayButton {tone} label={playLabel} onclick={onplay} />
	<div class="words">
		<div class="name">{name}</div>
		<div class={['caption', { low: /[gjpqy]/.test(name) }]}>{caption}</div>
	</div>
</div>

<style>
	.heard {
		display: flex;
		align-items: center;
		gap: 16px;
		min-width: 0;
	}
	.words {
		min-width: 0;
	}
	.name {
		font: 500 var(--name-size) / 1.12 var(--serif);
		font-size: min(var(--name-size), 15vw);
		letter-spacing: -0.02em;
		white-space: nowrap;
	}
	.caption {
		margin-top: -4px;
		color: #b4b6b6;
		font-size: 0.9375rem;
		line-height: 1.333;
	}
	/* Clear of the tail on a name such as "C major". */
	.low {
		margin-top: 4px;
	}
	@media (max-width: 860px) {
		.heard {
			gap: 12px;
		}
	}
</style>
