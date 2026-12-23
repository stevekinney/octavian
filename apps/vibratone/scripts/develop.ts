// Serves Vibratone through its Worker with `velveteen dev`, resolving the octavian workspace package
// to its TypeScript source. Pass `--port <number>` and `--ip <address>` to choose the address.
import { parseArgs } from 'node:util';

import { developApplication } from '@lostgradient/velveteen/development';

const { values } = parseArgs({
	options: { port: { type: 'string' }, ip: { type: 'string' } }
});

const server = await developApplication({
	routesDirectory: 'src/routes',
	browserConditions: ['source'],
	browserPlugins: ['./scripts/browser-worker-plugin.ts'],
	serverConditions: ['source'],
	...(values.port ? { port: Number(values.port) } : {}),
	...(values.ip ? { hostname: values.ip } : {})
});
console.log(`Vibratone is running at ${server.url}`);
process.exitCode = await server.closed;
