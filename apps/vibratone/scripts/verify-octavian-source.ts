// Checks that Vibratone's build resolves the octavian workspace package to its TypeScript source,
// using the export conditions `package-worker.ts` and `develop.ts` give Bun's bundler.
import { realpath } from 'node:fs/promises';
import * as path from 'node:path';

const applicationRoot = path.resolve(import.meta.dir, '..');
const workspaceRoot = path.resolve(applicationRoot, '../..');
const expectedEntry = await realpath(path.join(workspaceRoot, 'packages/octavian/src/index.ts'));
const importer = path.join(applicationRoot, 'src/lib/music.ts');
const entry = path.join(applicationRoot, '.verify-octavian-source.ts');

const result = await Bun.build({
	entrypoints: [entry],
	files: { [entry]: "export * from 'octavian';" },
	conditions: ['source'],
	metafile: true,
	throw: false
});
if (!result.success) throw new AggregateError(result.logs, 'Bun could not bundle octavian.');

const inputs = await Promise.all(
	Object.keys(result.metafile!.inputs).map((input) =>
		realpath(path.resolve(applicationRoot, input)).catch(() => input)
	)
);
if (!inputs.includes(expectedEntry)) {
	const octavianInputs = inputs.filter((input) => input.includes('octavian'));
	throw new Error(
		`Expected octavian to resolve to ${expectedEntry}, received ${octavianInputs.join(', ') || 'nothing'} (importer ${importer}).`
	);
}

process.stdout.write(`Vibratone resolves octavian to ${expectedEntry}.\n`);
