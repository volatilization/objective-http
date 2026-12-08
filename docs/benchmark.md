# Benchmark

Performance comparison of the same `objective-http` server under Node and Bun.

## Servers

Both variants compose the identical endpoint set (plain buffer, json buffer,
path parameter, streaming body):

- `benchmark/app.js` + `benchmark/server.js` — the `node:http` tree
  (`src/js/server`). The exact same code runs under both runtimes
  (`node benchmark/server.js` / `bun benchmark/server.js`), since Bun ships its
  own `node:http` on top of `Bun.serve`.
- `benchmark/app.bun.js` + `benchmark/server.bun.js` — the Bun-native tree
  (`src/bun`, see [bun.md](bun.md)): native `Request`/`Response` and
  `Bun.serve` routes (`bun benchmark/server.bun.js`).

Port is set via `PORT` (default `3000`).

## Load

`benchmark/load.js` runs [autocannon](https://github.com/mcfunley/autocannon)
against the running server. Tuning knobs:

| Env var       | Default                 | Description               |
| ------------- | ----------------------- | ------------------------- |
| `BENCH_URL`   | `http://localhost:3000` | Server URL                |
| `BENCH_PATH`  | `/test`                 | Request path              |
| `CONNECTIONS` | `100`                   | Concurrent connections    |
| `DURATION`    | `10`                    | Duration in seconds       |
| `PIPELINING`  | `1`                     | HTTP pipelining factor    |
| `WORKERS`     | `4`                     | Autocannon worker threads |

## Run

```bash
# server
node benchmark/server.js     # or: bun benchmark/server.js
bun benchmark/server.bun.js

# load (separate terminal)
node benchmark/load.js
```

## Results

Measured with Node `v26.12.1`, Bun `1.4.5`, autocannon `9.0.0`, 8 CPU cores,
100 connections, 10 s per run (after a 2 s warm-up):

| Server             | `/test`   | `/json/test?x=1` | `/users/123` |
| ------------------ | --------- | ---------------- | ------------ |
| node `node:http`   | 22.8k rps | 19.5k rps        | 22.5k rps    |
| bun `node:http`    | 30.1k rps | 26.3k rps        | 29.3k rps    |
| bun `src/bun` tree | 62.4k rps | 49.0k rps        | 59.7k rps    |

Raw baseline (no library, plain text response, same load):

| Server               | Throughput | avg latency |
| -------------------- | ---------- | ----------- |
| raw node `node:http` | 55.4k rps  | 1.19 ms     |
| raw `Bun.serve`      | 115.2k rps | 0.30 ms     |

Takeaways:

- Bun's HTTP transport is much faster than Node's (~2x on the raw baseline).
  The `node:http` tree on Bun gains ~30% from the transport alone, but the
  Bun-native `src/bun` tree (native `Request`/`Response`, `Bun.serve` routes,
  no `node:stream`) is ~2x faster than the `node:http` tree on Bun and ~2.7x
  faster than Node: it reaches ~54% of the raw `Bun.serve` baseline.
- The `src/bun` tree is the clear choice for Bun deployments; the `node:http`
  tree stays the portable fallback (it runs unchanged on both runtimes).
