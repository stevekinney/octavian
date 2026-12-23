// Preloaded only for component and rune tests (`*.svelte.test.ts`, `*.svelte.spec.ts`). It
// registers happy-dom before any test module loads, because Testing Library's `screen` binds
// to `document` when it is first evaluated. Other tests run without a DOM, as on a server.
import { GlobalRegistrator } from '@happy-dom/global-registrator';

GlobalRegistrator.register({ url: 'http://localhost/' });

const { afterEach, expect } = await import('bun:test');
const matchers = await import('@testing-library/jest-dom/matchers');
const { cleanup } = await import('@testing-library/svelte');

expect.extend(matchers as Parameters<typeof expect.extend>[0]);
afterEach(() => cleanup());
