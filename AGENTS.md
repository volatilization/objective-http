# AGENTS.md

Proxy-object library for building `node:http` servers, plus a small HTTP client.
Plain CommonJS objects composed by spread — no classes, no TypeScript, no transpilation (`sourceType: 'commonjs'`).

## Commands

| Command | What it actually does |
| --- | --- |
| `npm test` | Node built-in runner: `node --test --experimental-test-coverage --test-reporter=spec test/*.js test/**/*.js` (needs Node >= 20) |
| `npm run test:coverage` | `npm test` + coverage gate in `.scripts/coverage.sh` (uses `bc`) |
| `npm run lint` | ESLint flat config `.configs/eslint.mjs`; lints JS, JSON, **and Markdown**. Prettier rules included |
| `npm run build` | webpack: `src/js/index.js` -> `dist/index.js` (UMD, target node) + transformed `package.json`, `README.md`, `LICENSE` copied into `dist/` |
| `npm run release` | release-it `--no-npm --no-github`: version bump + git commit/tag only; requires `release/v*` branch |
| `npm run release:no-increment` | CI-only release: publishes `dist/` to npm, skips git ops |

Run a single test file: `node --test test/e2e/server.js`.

## Gotchas

- e2e tests bind real ports: 8080 (`test/e2e/server.js`), 8090 (`test/e2e/client.js`). Runs fail if those ports are taken or tests run in parallel.
- Coverage gate averages per-file line coverage and always excludes `test/` and every file named `index.js`. Never put real logic in `index.js` barrels — it is not measured.
- Coverage threshold = `COVERAGE_MIN_PERCENT` from `.env` (gitignored, local) then `.common.env` (committed). CI takes it from repo variables.
- Request/response methods are misspelled `recive()` (not `receive`); the file `src/js/server/response/chunk/chunkRersponse.js` is also misspelled and imported under that exact name. Do not "fix" these spellings — tests and README call them as-is.
- Client response headers arrive as a `Headers` instance; JSON responses convert them to plain objects via `Object.fromEntries`.
- All usage examples live in `docs/*.md`. Webpack copies only `package.json`, `README.md`, `LICENSE` into `dist/`, so `docs/` is never in the npm package — README links to the docs with absolute GitHub URLs (`blob/master/...`); update the branch in the links if the default branch changes.
- Real exports are `serverJsonChunkRequest`/`serverJsonChunkResponse` (same pattern for `client*`); there is no `serverJsonRequest` export.

## Architecture

- Everything is object composition: each module exports a plain object; concrete objects are built as `{ ...base, ...mixin, origin: base }` and each barrel `*/index.js` merges its mixins. Methods reach composed state through `this.getOrigin()`/`this.get*()` chains, not `this.` directly — follow this pattern when adding code.
- `src/js/index.js` exports `{ server, client }`; `src/js/server` and `src/js/client` are independent trees. Tests require them directly (`require('../../src/js/server')`), not the package root.
- Server: `server` (`start()`/`stop()`) holds an `endpoints` object whose `collection` lists composed endpoints: `{ ...chunkEndpoint, request, response, implementation }`. An implementation is just `{ route: { method, path }, handle({ query, headers, body }) }` returning `{ status, body }`.
- Routing matches `JSON.stringify({ method, path })` (linear `.find` in `endpoints.js`, or a `Map` in `routeMapEndpoints.js`); query string is ignored. No match throws `Error` with `cause.code = 'ENDPOINT_NOT_IMPLEMENTED'`; the server catches and sends it through `errorResponse`.
- Errors: `errorResponse` responds 500 with the error message (`text/plain`). `statusMapErrorResponse` maps `error.cause.code` -> status (`INVALID_REQUEST` 400, `ENDPOINT_NOT_IMPLEMENTED` 501). Custom error responses spread these and override `send()`.
- Client: spread `clientChunkRequest`/`clientJsonChunkRequest`, set `url`/`options`/`body`, then `await` `.send()` -> `{ status, headers, body, ok() }`.

## Conventions

- Formatting: 4-space indent, single quotes (`.configs/prettier.mjs`), enforced through ESLint.
- Branch flow: `develop` -> `release/v*` (release-it commits `release vX.Y.Z`) -> PR into `master`. CI (`check.yml`) runs lint + test:coverage on PRs to `master`; releases run via manual `release.yml` workflow.
- Env loading: `.configs/release-it.mjs` loads `.env` then `.common.env` via dotenvx; `.scripts/coverage.sh` sources both. `.env` is gitignored and holds real secrets — never commit it.
- npm publishes `dist/` only; anything that must appear in the published package (e.g. new `package.json` fields) must survive the CopyPlugin transform in `.configs/webpack.mjs`.
