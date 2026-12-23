# Vibratone

Vibratone is the private Svelte application in the Octavian monorepo. It runs on
[Velveteen](https://www.npmjs.com/package/@lostgradient/velveteen) and is served as a Cloudflare
Worker. Install dependencies from the repository root so Bun links the local `octavian` workspace
package.

## Development

Run the application from the repository root:

```sh
bun install --frozen-lockfile
bun run --cwd apps/vibratone dev
```

`dev` serves the Worker through `velveteen dev` and Wrangler, using `wrangler.jsonc`, which also
enables the development-only `/scheduler-smoke` and `/component-fixtures` pages. `build` packages a
relocatable Worker in `artifact/`, and `preview` serves that artifact with `wrangler dev --local`.

The package opts into Octavian's `source` export condition. Imports from `octavian` resolve to
`packages/octavian/src` during local development, tests, and builds without changing the imports
used by published npm consumers.

## Validation

Run the application checks directly when iterating:

```sh
bun run --cwd apps/vibratone lint
bun run --cwd apps/vibratone typecheck
bun run --cwd apps/vibratone test
bun run --cwd apps/vibratone test:e2e
bun run --cwd apps/vibratone build
```

`test` runs two `bun test` lanes: `test:server` without a DOM, and `test:dom` for components and
rune modules on happy-dom. Component behaviour that needs real layout runs in Playwright's
development project against `/component-fixtures`.

The root `bun run validate` command covers formatting, linting, type checking, unit tests, builds,
and Octavian's package checks. Browser tests run separately through `bun run test:e2e` and the
dedicated GitHub Actions job.
