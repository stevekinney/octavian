// Builds Hemitone and packages it as a relocatable Cloudflare Worker in `artifact/`: the bundled
// Worker, the public files the build manifest lists, and the Wrangler configuration. This follows
// the "Package a Worker for Wrangler" recipe in Velveteen's README.
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { buildProduction } from '@lostgradient/velveteen/build';

import browserWorkerPlugin from './browser-worker-plugin.ts';

const project = join(import.meta.dir, '..');
const artifact = join(project, 'artifact');
// Resolve the octavian workspace package to its TypeScript source, as development does.
const conditions = ['source'];

const generation = await buildProduction({
	projectDirectory: project,
	routesDirectory: join(project, 'src/routes'),
	staticDirectory: join(project, 'static'),
	outputDirectory: join(project, 'output'),
	browserConditions: conditions,
	browserPlugins: [browserWorkerPlugin],
	serverConditions: conditions
});

// Bundle the Worker in place, resolving its generated modules from the new generation, as
// `velveteen dev` does; the generated registry imports server files relative to itself.
await rm(artifact, { recursive: true, force: true });
const bundle = await Bun.build({
	entrypoints: [join(project, 'worker.ts')],
	outdir: join(artifact, 'worker'),
	target: 'node',
	format: 'esm',
	external: ['node:*', 'cloudflare:*'],
	conditions: ['workerd', 'worker', ...conditions],
	plugins: [
		{
			name: 'hemitone-generation',
			setup(builder) {
				builder.onResolve({ filter: /(?:^|\/)velveteen-(?:manifest|registry)\.js$/ }, (args) => ({
					path: join(generation.directory, args.path.slice(args.path.lastIndexOf('velveteen-')))
				}));
			}
		}
	]
});
if (!bundle.success) throw new AggregateError(bundle.logs, 'The Worker did not bundle');

const { assets } = (await Bun.file(join(generation.directory, 'manifest.json')).json()) as {
	assets: { file: string; url: string }[];
};
for (const asset of assets) {
	const destination = join(artifact, 'public', asset.url);
	await mkdir(dirname(destination), { recursive: true });
	await cp(join(generation.directory, asset.file), destination);
}

await writeFile(
	join(artifact, 'wrangler.json'),
	`${JSON.stringify(
		{
			name: 'hemitone',
			main: 'worker/worker.js',
			compatibility_date: '2026-12-01',
			compatibility_flags: ['nodejs_compat'],
			assets: { directory: 'public', binding: 'ASSETS' },
			// Serve hemitone.app alone: browsers keep saved answers separately for each address.
			workers_dev: false,
			preview_urls: false
		},
		null,
		'\t'
	)}\n`
);

console.log(`Packaged ${assets.length} public files and the Worker in ${artifact}.`);
