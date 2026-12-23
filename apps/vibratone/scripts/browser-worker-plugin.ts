// Bundles each `*.worker.ts` that browser code imports with `{ type: 'file' }`, so the import is the
// public URL of a runnable script. Velveteen does not bundle web workers itself.
import { resolve } from 'node:path';

import type { BunPlugin } from 'bun';

// Velveteen matches plain files to their source bytes, which bundling changes, so these need a
// namespace of their own.
const namespace = 'browser-worker';

const browserWorkerPlugin: BunPlugin = {
	name: 'vibratone-browser-worker',
	setup(builder) {
		builder.onResolve({ filter: /\.worker\.ts$/ }, ({ path, resolveDir }) => ({
			// The emitted file keeps this extension, and browsers only run scripts served as JavaScript.
			path: resolve(resolveDir, path).replace(/\.ts$/, '.js'),
			namespace
		}));
		builder.onLoad({ filter: /.*/, namespace }, async ({ path }) => {
			// A separate process, because a nested `Bun.build` deadlocks the development server.
			const bundle = Bun.spawn(
				[
					process.execPath,
					'build',
					path.replace(/\.js$/, '.ts'),
					'--target=browser',
					'--conditions=source',
					'--minify'
				],
				{ stderr: 'inherit' }
			);
			const contents = await new Response(bundle.stdout).text();
			if ((await bundle.exited) !== 0) throw new Error(`${path} did not bundle`);
			return { contents, loader: 'file' };
		});
	}
};

export default browserWorkerPlugin;
