import { plugin } from 'bun';
import { beforeEach, expect } from 'bun:test';

import { createSveltePlugin } from '@lostgradient/velveteen/compiler';

// Compile `.svelte` components and `.svelte.ts` rune modules the way the browser build does,
// with styles injected so components carry their own CSS.
await plugin(
	createSveltePlugin({ target: 'client', development: true, hmr: false, css: 'injected' })
);

// Every test must assert something, as Vitest's `requireAssertions` enforced before.
beforeEach(() => {
	expect.hasAssertions();
});
