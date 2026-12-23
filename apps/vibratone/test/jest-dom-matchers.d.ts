// Types for the `@testing-library/jest-dom` matchers that `test/dom.ts` registers on Bun's
// `expect`. The package's own `types/bun.d.ts` is not in its `exports` map, so the same
// augmentation is declared here from the exported `./matchers` subpath.
import { type TestingLibraryMatchers } from '@testing-library/jest-dom/matchers';
import { type expect } from 'bun:test';

declare module 'bun:test' {
	interface Matchers<T = unknown> extends TestingLibraryMatchers<
		ReturnType<typeof expect.stringContaining>,
		T
	> {}
}
