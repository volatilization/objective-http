# AGENTS.md

Proxy-object library for building HTTP servers (`node:http` or `Bun.serve`), plus a small `fetch`-based HTTP client.
Plain ESM objects composed by spread — no classes, no TypeScript, no transpilation (`"type": "module"`, `sourceType: 'module'`).

## Commands

| Command                        | What it actually does                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `npm test`                     | Bun test runner over `./test/unit` and `./test/e2e` (all tests use `*.test.js` naming); `test/benchmark` is not included |
| `npm run test:coverage`        | `bun test --coverage` over the full suite + coverage gate in `.scripts/coverage.sh` (uses `bc`)                          |
| `npm run lint`                 | Built-in `bun lint` with ESLint flat config `.configs/eslint.mjs`; lints JS, JSON, **and Markdown**                      |
| `npm run prettier`             | Built-in `bun fmt --check` with `.configs/prettier.mjs`                                                                  |
| `npm run release`              | `bunx release-it`: version bump + git commit/tag only; requires `release/v*` branch (release-it still runs on Node)      |
| `npm run release:no-increment` | CI-only release: publishes to npm, skips git ops                                                                         |

Run a single test file: `bun test test/e2e/server.test.js`.

## Gotchas

- e2e tests bind real ports: 8080 (`test/e2e/server.test.js`), 8090 (`test/e2e/client.test.js`). Runs fail if those ports are taken or tests run in parallel.
- The bun e2e tests bind real ports — 8081 (`test/e2e/bun.test.js`), 8082 (`test/e2e/bun-client.test.js`) — and require the Bun runtime; the whole suite runs under `bun test` (the `typeof Bun === 'undefined'` guard only matters if files are run under Node's runner).
- Coverage gate reads the line percentage (column 2) from the `All files` row of `bun test --coverage` output (bun excludes test files from the report automatically). `index.js` barrels are measured too — keep them trivial.
- Coverage threshold = `COVERAGE_MIN_PERCENT` from `.env` (gitignored, local) then `.common.env` (committed). CI takes it from repo variables.
- Client response headers arrive as a `Headers` instance; JSON responses convert them to plain objects via `Object.fromEntries`.
- All usage examples live in `docs/*.md`. The npm package is limited to `files: ["src"]` (plus auto-included `package.json`, `README.md`, `LICENSE`), so `docs/` is never published — README links to the docs with absolute GitHub URLs (`blob/master/...`); update the branch in the links if the default branch changes.
- Buffer JSON request/response types are exported as `jsonBufferRequest`/`jsonBufferResponse` (same pattern for `client*`); there is no `serverJsonRequest` export.

## Architecture

- Everything is object composition: each module exports a plain object; concrete objects are built as `{ ...base, ...mixin, origin: base }` and each barrel `*/index.js` merges its mixins. Methods reach composed state through `this.getOrigin()`/`this.get*()` chains, not `this.` directly — follow this pattern when adding code.
- `adam` (`src/js/adam.js`) is the primordial object: modules are plain method objects, and `src/js/assemble.js` inlines `{ ...adam, ...mixin }` into every object it exports, so everything the library hands out descends from one object. Adam carries `getOrigin()` (spreads the parent `this.origin ?? this` once, then copies the union of the chain's state fields from the composed object — the union is cached in a module-scope `WeakMap`) and the default `getStateFields()` (returns `[]`). Objects that own state fields override `getStateFields()` inline (returning their field names as an array literal) — they never redefine `getOrigin`.
- `src/js/index.js` has named exports `{ adam, server, client, bun }` (`bun` is a `export * as` namespace); `src/js/server` and `src/js/client` are independent trees (default exports). Tests import them directly (`import serverTree from '../../src/js/server/index.js'`), not the package root.
- One composition point: `src/js/assemble.js` exports two assemblers that inline adam. `server` takes a transport layer (7 modules: `server.js`, `endpoint/endpoint.js`, `endpoint/endpoints.js`, `request/request.js`, `request/buffer/bufferRequest.js`, `response/response.js`, `response/buffer/bufferResponse.js`) and builds the `{ server, endpoint, request, response }` tree (used by `src/js/server/index.js` and `src/js/bun/index.js`); `client` takes 4 fetch-based modules and builds the `{ request, response }` tree (`src/js/client/index.js`).
- The client is shared between runtimes: it is built on `fetch` (available in both Node and Bun), so `src/js/client` is a single tree and `src/js/bun` just re-exports it (`bun.client === (await import('../client/index.js')).default`).
- Server: `server` (`start()`/`stop()`) holds an `endpoints` object whose `all` lists composed endpoints: `{ ...endpoint, request, response, implementation }`. An implementation is just `{ route: { method, path }, handle({ query, headers, pathParams, body }) }` returning `{ status, body }`.
- Routing scans compiled endpoint segments linearly in `endpoints.js` (precomputed via `getCompiled()`), supporting `:param` segments; query string is ignored. No match throws `Error` with `cause.code = 'ENDPOINT_NOT_IMPLEMENTED'`; the server catches and sends it through `errorResponse`.
- Errors: `errorBufferResponse` maps an error to a status via its `errorMap` callback (fallback 500) and responds with the error message. Custom error responses spread it and override `send()`.
- Client: spread `bufferRequest`/`jsonBufferRequest`, set `url`/`options`/`body`, then `await` `.send()` -> `{ status, headers, body, ok() }`.

## Conventions

- Formatting: 4-space indent, single quotes (`.configs/prettier.mjs`), enforced through ESLint.
- Branch flow: `develop` -> `release/v*` (release-it commits `release vX.Y.Z`) -> PR into `master`. CI (`check.yml`) runs lint + test:coverage on PRs to `master`; releases run via manual `release.yml` workflow.
- Env loading: `.configs/release-it.mjs` loads `.env` then `.common.env` via Node's native `process.loadEnvFile()` (release-it itself still runs on Node — `bunx` respects its `node` shebang); `.scripts/coverage.sh` sources both via shell. `.env` is gitignored and holds real secrets — never commit it. CI provides `RELEASE_IT_GITHUB_TOKEN` and `COVERAGE_MIN_PERCENT` via workflow env; both workflows install Bun via `oven-sh/setup-bun`.
- npm publishes the source directly (no build step). Package contents are controlled by the `files` field in `package.json` (`["src"]`); anything that must appear in the published package must be listed there.
