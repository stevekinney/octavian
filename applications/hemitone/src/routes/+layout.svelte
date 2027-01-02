<script lang="ts">
	import '@lostgradient/cinder/styles';
	import { onMount } from 'svelte';
	import Navigation from '@lostgradient/cinder/navigation';
	import NavigationItem from '@lostgradient/cinder/navigation-item';
	import Button from '@lostgradient/cinder/button';
	import '../app.css';
	import { getNavigationState } from '@lostgradient/velveteen/navigation';
	import LogoMark from '../lib/components/logo-mark.svelte';
	import SiteFooter from '../lib/components/site-footer.svelte';

	const pages = [
		{ href: '/ear-training', label: 'Ear training' },
		{ href: '/chord-training', label: 'Chord training' },
		{ href: '/key-signatures', label: 'Key signatures' },
		{ href: '/fretboard', label: 'Fretboard' },
		{ href: '/chords', label: 'Chord finder' },
		{ href: '/progress', label: 'Progress' }
	];

	let { children } = $props();
	const navigation = getNavigationState();
	const pathname = $derived(new URL(navigation.page.payload.url).pathname);
	const currentLabel = $derived(pages.find((page) => page.href === pathname)?.label ?? '');
	let mobileMenuOpen = $state(false);
	let mounted = $state(false);
	onMount(() => {
		mounted = true;
	});
</script>

<svelte:head>
	<link rel="icon" href="/favicon.ico" sizes="32x32" />
	<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
	<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
	<link rel="manifest" href="/manifest.webmanifest" />
	<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
	<meta name="theme-color" content="#070808" media="(prefers-color-scheme: dark)" />
</svelte:head>

<div class="site">
	<Navigation class="site-navigation" label="Primary" bind:mobileMenuOpen>
		{#snippet brand()}
			<a class="brand" href="/"><LogoMark />Hemitone</a>
		{/snippet}
		{#snippet menuToggle(attributes)}
			<span class="menu">
				<span class="current-page" aria-hidden="true">{currentLabel}</span>
				<Button
					variant="secondary"
					iconOnly
					aria-label="Navigation menu"
					{...attributes}
					disabled={!mounted}
				>
					<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
						<path
							d="M2 5h14M2 13h14"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
						/>
					</svg>
				</Button>
			</span>
		{/snippet}
		{#snippet items({ variant })}
			{#each pages as page (page.href)}
				<NavigationItem href={page.href} {variant} active={pathname === page.href}>
					{page.label}
				</NavigationItem>
			{/each}
		{/snippet}
	</Navigation>

	{@render children()}
	<SiteFooter />
</div>

<style>
	.site {
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 44px;
		color: var(--ink);
		font: 700 1.125rem/1.333 var(--sans);
		letter-spacing: -0.01em;
		text-decoration: none;
	}
	.menu {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.current-page {
		color: var(--subtle);
		font-weight: 500;
		white-space: nowrap;
	}
	.site :global(.site-navigation) {
		min-block-size: 65px;
		padding-inline: var(--gutter);
		background: var(--paper);
	}
	.site :global(.site-navigation .cinder-navigation__items:not([data-cinder-mobile-panel])) {
		align-self: stretch;
		justify-content: flex-end;
		gap: clamp(16px, 2vw, 28px);
	}
	.site
		:global(
			.site-navigation
				.cinder-navigation__items:not([data-cinder-mobile-panel])
				.cinder-navigation-item
		) {
		align-self: stretch;
		min-height: 64px;
		padding: 0;
		border: 0;
		border-radius: 0;
		font-size: 0.9375rem;
		white-space: nowrap;
	}
	.site
		:global(
			.site-navigation
				.cinder-navigation__items:not([data-cinder-mobile-panel])
				.cinder-navigation-item:hover
		) {
		background: transparent;
	}
	/* Cinder means to draw no divider here, but its row stylesheet loads later and wins (COR-3516). */
	.site :global(.site-navigation .cinder-navigation-item::after) {
		content: none;
	}
	.site
		:global(
			.site-navigation
				.cinder-navigation__items:not([data-cinder-mobile-panel])
				.cinder-navigation-item[data-active='true']
		) {
		font-weight: 600;
		box-shadow: inset 0 -2px 0 var(--ink);
	}
	/* Beside the logo and the menu there is no room left for the page's name. */
	@container cinder-navigation (width < 18rem) {
		.current-page {
			display: none;
		}
		.site :global(.site-navigation .cinder-navigation__brand) {
			min-inline-size: 0;
			flex-shrink: 1;
		}
		.brand {
			overflow-wrap: anywhere;
		}
	}
	/* A drill on a phone keeps every pixel of height it can. */
	@media (max-width: 640px) and (orientation: portrait),
		(max-height: 560px) and (orientation: landscape) {
		/* As large as the settings button under it. */
		.menu :global(.cinder-button) {
			width: 44px;
			height: 44px;
			min-height: 44px;
		}
		.site:has(:global(.drill)) :global(.site-navigation) {
			min-block-size: 52px;
			padding-block: 0;
			flex-wrap: nowrap;
			column-gap: 8px;
		}
		.site:has(:global(.drill))
			:global(
				.site-navigation
					.cinder-navigation__items:not([data-cinder-mobile-panel])
					.cinder-navigation-item
			) {
			min-height: 48px;
		}
		.site:has(:global(.drill)) > :global(footer) {
			display: none;
		}
	}
</style>
