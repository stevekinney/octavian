# Hemitone

Hemitone is the private Svelte application in the Octavian monorepo. It runs on
[Velveteen](https://www.npmjs.com/package/@lostgradient/velveteen) and is served as a Cloudflare
Worker. Install dependencies from the repository root so Bun links the local `octavian` workspace
package.

## Pages

- `/ear-training`, `/chord-training`, `/key-signatures` and `/fretboard` are drills. They share one
  loop, in `src/lib/learning/drills`: a right answer moves on by itself, a miss waits so the two
  sounds can be compared, and a set ends with a score. `?seed=` repeats a set of questions, and
  `?focus=` narrows a drill to the subjects listed.
- `/chords` finds every way to play a chord by name, or names the shape on the neck. The search runs
  in a Web Worker that `scripts/browser-worker-plugin.ts` bundles, because
  Velveteen does not bundle workers.
- `/progress` reads the saved answers and links back to a drill with the weakest subjects.

Each page's title, description and link-preview picture come from the `metadata` its `+page.ts`
exports, and `src/routes/+layout.ts` holds what they share. `/sitemap.xml` lists every page except
those marked `noindex`, so a new public page needs only its `metadata`.

Everything a person saves stays in their browser's local storage, under keys that start with
`hemitone:`.

## Development

Run the application from the repository root:

```sh
bun install --frozen-lockfile
bun run --cwd applications/hemitone dev
```

`dev` serves the Worker through `velveteen dev` and Wrangler, using `wrangler.jsonc`, which also
enables the development-only `/scheduler-smoke` and `/component-fixtures` pages. `build` packages a
relocatable Worker in `artifact/`, and `preview` serves that artifact with `wrangler dev --local`.

The package opts into Octavian's `source` export condition. Imports from `octavian` resolve to
`packages/octavian/src` during local development, tests, and builds without changing the imports
used by published npm consumers.

## Deployment

Every push to `main` deploys to [hemitone.app](https://hemitone.app) once all the other checks in
`.github/workflows/ci.yaml` pass. The job builds the Worker, runs the `deploy` script, and confirms
that the live site answers. It reads `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from the
repository's `production` environment, which only `main` can use.

The domain is already connected to the Worker, so deploying leaves it alone. If hemitone.app is ever disconnected, someone signed in to Cloudflare can build and reconnect it with
`bun run --cwd applications/hemitone deploy --domain hemitone.app`.

To put an earlier version back, run
`bun run --cwd applications/hemitone wrangler rollback --name hemitone`.

## Validation

Run the application checks directly when iterating:

```sh
bun run --cwd applications/hemitone lint
bun run --cwd applications/hemitone typecheck
bun run --cwd applications/hemitone test
bun run --cwd applications/hemitone test:e2e
bun run --cwd applications/hemitone build
```

Name a file to run one browser spec, for example
`bun run --cwd applications/hemitone test:e2e:production e2e/chords.e2e.ts`. Playwright flags work too.

`test` runs two `bun test` lanes: `test:server` without a DOM, and `test:dom` for components and
rune modules on happy-dom. Component behaviour that needs real layout runs in Playwright's
development project against `/component-fixtures`.

The root `bun run validate` command covers formatting, linting, type checking, unit tests, builds,
and Octavian's package checks. Browser tests run separately through `bun run test:e2e` and the
dedicated GitHub Actions job.
