# AGENTS.md

Proxy-object library for building `node:http` servers, plus a small HTTP client.
Plain CommonJS objects composed by spread — no classes, no TypeScript, no transpilation (`sourceType: 'commonjs'`).

## Commands

| Command                        | What it actually does                                                                                                                     |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                     | Node built-in runner: `node --test --experimental-test-coverage --test-reporter=spec` (native recursive test discovery; needs Node >= 20) |
| `npm run test:coverage`        | `npm test` + coverage gate in `.scripts/coverage.sh` (uses `bc`)                                                                          |
| `npm run lint`                 | ESLint flat config `.configs/eslint.mjs`; lints JS, JSON, **and Markdown**. Prettier rules included                                       |
| `npm run release`              | release-it `--no-npm --no-github`: version bump + git commit/tag only; requires `release/v*` branch                                       |
| `npm run release:no-increment` | CI-only release: publishes to npm, skips git ops                                                                                          |

Run a single test file: `node --test test/e2e/server.js`.

## Gotchas

- e2e tests bind real ports: 8080 (`test/e2e/server.js`), 8090 (`test/e2e/client.js`). Runs fail if those ports are taken or tests run in parallel.
- Coverage gate reads the line percentage from the `all files` row of `node --test` coverage output (test files are excluded automatically). `index.js` barrels are measured too — keep them trivial.
- Coverage threshold = `COVERAGE_MIN_PERCENT` from `.env` (gitignored, local) then `.common.env` (committed). CI takes it from repo variables.
- Request/response methods are misspelled `recive()` (not `receive`). Do not "fix" this spelling — tests and README call it as-is.
- Client response headers arrive as a `Headers` instance; JSON responses convert them to plain objects via `Object.fromEntries`.
- All usage examples live in `docs/*.md`. The npm package is limited to `files: ["src"]` (plus auto-included `package.json`, `README.md`, `LICENSE`), so `docs/` is never published — README links to the docs with absolute GitHub URLs (`blob/master/...`); update the branch in the links if the default branch changes.
- Buffer JSON request/response types are exported as `jsonBufferRequest`/`jsonBufferResponse` (same pattern for `client*`); there is no `serverJsonRequest` export.

## Architecture

- Everything is object composition: each module exports a plain object; concrete objects are built as `{ ...base, ...mixin, origin: base }` and each barrel `*/index.js` merges its mixins. Methods reach composed state through `this.getOrigin()`/`this.get*()` chains, not `this.` directly — follow this pattern when adding code.
- `src/js/index.js` exports `{ server, client }`; `src/js/server` and `src/js/client` are independent trees. Tests require them directly (`require('../../src/js/server')`), not the package root.
- Server: `server` (`start()`/`stop()`) holds an `endpoints` object whose `all` lists composed endpoints: `{ ...endpoint, request, response, implementation }`. An implementation is just `{ route: { method, path }, handle({ query, headers, pathParams, body }) }` returning `{ status, body }`.
- Routing scans compiled endpoint segments linearly in `endpoints.js` (precomputed via `getCompiled()`), supporting `:param` segments; query string is ignored. No match throws `Error` with `cause.code = 'ENDPOINT_NOT_IMPLEMENTED'`; the server catches and sends it through `errorResponse`.
- Errors: `errorBufferResponse` maps an error to a status via its `errorMap` callback (fallback 500) and responds with the error message. Custom error responses spread it and override `send()`.
- Client: spread `bufferRequest`/`jsonBufferRequest`, set `url`/`options`/`body`, then `await` `.send()` -> `{ status, headers, body, ok() }`.

## Conventions

- Formatting: 4-space indent, single quotes (`.configs/prettier.mjs`), enforced through ESLint.
- Branch flow: `develop` -> `release/v*` (release-it commits `release vX.Y.Z`) -> PR into `master`. CI (`check.yml`) runs lint + test:coverage on PRs to `master`; releases run via manual `release.yml` workflow.
- Env loading: `.configs/release-it.mjs` loads `.env` then `.common.env` via Node's native `process.loadEnvFile()` (Node >= 20.12); `.scripts/coverage.sh` sources both via shell. `.env` is gitignored and holds real secrets — never commit it. CI provides `RELEASE_IT_GITHUB_TOKEN` and `COVERAGE_MIN_PERCENT` via workflow env.
- npm publishes the source directly (no build step). Package contents are controlled by the `files` field in `package.json` (`["src"]`); anything that must appear in the published package must be listed there.
