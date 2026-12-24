# AGENTS.md

Proxy-object library for building HTTP servers on Bun (`Bun.serve`), plus a small `fetch`-based HTTP client.
Plain ESM objects composed by spread — no classes, no TypeScript, no transpilation (`"type": "module"`, `sourceType: 'module'`).

## Commands

| Command                        | What it actually does                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `bun run test`                 | Bun test runner over `./test/unit` and `./test/e2e` (all tests use `*.test.js` naming); `test/benchmark` is not included |
| `bun run test:coverage`        | `bun test --coverage` over the full suite + coverage gate in `.scripts/coverage.sh` (uses `bc`)                          |
| `bun run lint`                 | Built-in `bun lint` with ESLint flat config `.configs/eslint.mjs`; lints JS, JSON, **and Markdown**                      |
| `bun run fmt`                  | Built-in `bun fmt --check` with `.configs/prettier.mjs` scanning `.`                                                     |
| `bun run bench`                | Load benchmark of the `Bun.serve` server (see `docs/benchmark.md`)                                                       |
| `bun run release`              | `bunx release-it`: version bump + git commit/tag only; requires `release/v*` branch (release-it still runs on Node)      |
| `bun run release:no-increment` | CI-only release: publishes to npm, skips git ops                                                                         |

Run a single test file: `bun test test/e2e/server.test.js`.

## Gotchas

- e2e tests bind real ports: 8080 (`test/e2e/server.test.js`), 8082 (`test/e2e/client.test.js`; 8083 is used for a connection-error assertion). Runs fail if those ports are taken or tests run in parallel.
- Coverage gate reads the line percentage (column 2) from the `All files` row of `bun test --coverage` output (bun excludes test files from the report automatically). `index.js` barrels are measured too — keep them trivial.
- Coverage threshold = `COVERAGE_MIN_PERCENT` from `.env` (gitignored, local) then `.common.env` (committed; currently 75). CI takes it from repo variables.
- Client response headers arrive as a `Headers` instance; JSON responses convert them to plain objects via `Object.fromEntries`.
- `content-length` is computed in `Response.send()` for string/Buffer bodies and by Bun itself for json responses (`Response.json` serializes and sets it on the wire) — `getHeaders()` output no longer contains it.
- objective-http depends on the `objective-gen` npm package (the extracted adam, published at 0.0.1).
- All usage examples live in `docs/server.md`, `docs/client.md`, `docs/benchmark.md`. The npm package is limited to `files: ["src"]` (plus auto-included `package.json`, `README.md`, `LICENSE`), so `docs/` is never published — README links to the docs with absolute GitHub URLs (`blob/master/...`); update the branch in the links if the default branch changes.
- Buffer JSON request/response types are exported as `jsonBufferRequest`/`jsonBufferResponse` (same pattern for `client*`; server response also has `plainBufferResponse`); there is no `serverJsonRequest` export.
- ESLint uses `globals.bunBuiltin` (`Bun`, `Buffer`, `process`, `fetch`, ... are declared); do not add `/* global Bun */` comments — they trip `no-redeclare`.
- package.json scripts must spell bun builtins out as `bun test` / `bun lint` / `bun fmt` — inside a script body the bare word resolves through bash, so `test` hits the shell builtin and `fmt` hits `/usr/bin/fmt` instead of bun's commands.

## Architecture

- Everything is object composition: each module exports a plain object; concrete objects are built as `{ ...base, ...mixin, origin: base }` and each barrel `*/index.js` merges its mixins. Methods reach composed state through `this.getOrigin()`/`this.get*()` chains, not `this.` directly — follow this pattern when adding code.
- `adam` is the primordial object, provided by the `objective-gen` npm package; the tree barrels (`src/js/server/index.js`, `src/js/client/index.js`) spread `{ ...adam, ...mixin }` into every object they export, so everything the library hands out descends from one object. Adam carries `getOrigin(proxy)`: it builds a view — the origin's methods plus every non-function own property of the proxy (`origin` itself excluded). The state contract is derived, not declared: functions are methods, everything else is data that flows through views, so types like jsonBufferRequest work with any user wrapper over bufferRequest without either side knowing the other's fields — there are no state-field declarations anywhere. `bun build --aot --explain` flags the dynamic property writes in `getOrigin` as a slow path and that is accepted.
- `src/js/index.js` has named exports `{ adam, server, client }`; `src/js/server` and `src/js/client` are independent trees (default exports). Tests import them directly (`import serverTree from '../../src/js/server/index.js'`), not the package root. Tracing lives in separate barrels `src/js/server/trace/index.js` and `src/js/client/trace/index.js` (mixins `traceEndpoint`/`traceRequest`, composed like any other mixin with `tracer`/`propagator` injected as data fields — the core stays OpenTelemetry-agnostic).
- Composition points: each tree's `index.js` spreads adam inline and merges its mixins directly — `src/js/server/index.js` merges the 7 transport modules (`server.js`, `endpoint/endpoint.js`, `endpoint/endpoints.js`, `request/request.js`, `request/buffer/bufferRequest.js`, `response/response.js`, `response/buffer/bufferResponse.js`, plus the `type/` mixins) into the `{ server, endpoint, request, response }` tree; `src/js/client/index.js` merges the 4 fetch-based modules into the `{ request, response }` tree. There is no separate assembler module.
- The server transport is Bun-native: `Bun.serve` with a `routes` table built by `endpoints.getRoutes()` — matching, `:param` precedence and percent-decoding are done by Bun (values arrive as `request.params`). The server `start()`/`stop()` wraps the `Bun.serve` instance. There is no manual try/catch around handlers: any thrown error (from an endpoint handler, or from the `fetch` fallback for unmatched requests, which throws `Error` with `cause.code = 'ENDPOINT_NOT_IMPLEMENTED'`) reaches Bun.serve's `error` callback, which responds via `errorResponse` (`errorMap` sees the original error with its `cause`).
- Errors: `errorBufferResponse` maps an error to a status via its `errorMap` callback (fallback 500) and responds with the error message. Custom error responses spread it and override `send()`.
- Client: spread `bufferRequest`/`jsonBufferRequest`, set `url`/`options`/`body`, then `await` `.send()` -> `{ status, headers, body, ok() }`.

## Conventions

- Formatting: 4-space indent, single quotes (`.configs/prettier.mjs`), enforced through ESLint.
- Branch flow: `develop` -> `release/v*` (release-it commits `release vX.Y.Z`) -> PR into `master`. CI (`check.yml`) runs lint + test:coverage on PRs to `master` (Bun only); releases run via manual `release.yml` workflow (keeps Node for release-it + `npm publish` with OIDC).
- Env loading: `.configs/release-it.mjs` loads `.env` then `.common.env` via Node's native `process.loadEnvFile()` (release-it itself still runs on Node — `bunx` respects its `node` shebang); `.scripts/coverage.sh` sources both via shell. `.env` is gitignored and holds real secrets — never commit it. CI provides `RELEASE_IT_GITHUB_TOKEN` and `COVERAGE_MIN_PERCENT` via workflow env; `check.yml` installs Bun via `oven-sh/setup-bun`.
- npm publishes the source directly (no build step). Package contents are controlled by the `files` field in `package.json` (`["src"]`); anything that must appear in the published package must be listed there.
