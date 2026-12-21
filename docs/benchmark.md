# Benchmark

Compares the `node:http` server implementation running on Node.js with the
`Bun.serve` implementation running on Bun, using the same application code and
the same load profile.

Both servers expose the same two endpoints:

- `GET /fast` — builds a per-request business object graph via object spread,
  waits asynchronously (`1000 ms` by default), then returns it as JSON;
- `GET /slow` — the same, but waits `3000 ms` by default.

Every request creates new nested objects (`--objects`, `64` by default), holds
them while the async wait is in progress, and releases them after the response
is sent. The load driver mixes `/fast` and `/slow` requests 50/50.

## Run

```bash
npm run bench:node
npm run bench:bun
```

Each run takes about 3 minutes (15 second warmup + 180 second measurement) and
writes a JSON report to `test/benchmark/results/` (gitignored):

```bash
npm run bench:node -- --duration 3600
npm run bench:bun -- --duration 3600
```

A short smoke run:

```bash
npm run bench:node -- --duration 5 --warmup 1
```

Options are passed through `--`:

| Option              | Default                  | Description                           |
| ------------------- | ------------------------ | ------------------------------------- |
| `--target`          | `node`                   | `node` or `bun` server implementation |
| `--duration`        | `180`                    | Measurement window, seconds           |
| `--warmup`          | `15`                     | Warmup before measurement, seconds    |
| `--concurrency`     | `64`                     | Concurrent in-flight requests         |
| `--wait-fast`       | `1000`                   | `/fast` async wait, milliseconds      |
| `--wait-slow`       | `3000`                   | `/slow` async wait, milliseconds      |
| `--objects`         | `64`                     | Nested business objects per request   |
| `--port`            | `8100` / `8101`          | Server port (node / bun)              |
| `--sample-interval` | `500`                    | Metrics sampling interval, ms         |
| `--out`             | `test/benchmark/results` | Result JSON path                      |
| `--help`            |                          | Show all options                      |

## What is measured

The server process samples itself every `--sample-interval` milliseconds:

- **CPU** — `process.cpuUsage()` deltas as a percentage of one core; values
  above `100%` mean multiple threads (GC/JIT, runtime threads) were busy.
  The average is time-weighted; median/p95/p99/peak are over interval samples.
- **Memory** — `process.memoryUsage()` fields: `rss`, `heapTotal`, `heapUsed`,
  `external`, `arrayBuffers` (bytes in the JSON report, MiB in the console).
- **Load** — completed requests, RPS, errors and request latency percentiles,
  measured by the driver process.

Each metric reports `avg`, `median`, `p95`, `p99` and `peak`. Measurement of
CPU time includes all threads of the server process. The load driver runs in a
separate process on the same machine, so for the cleanest comparison run the
two targets sequentially, not simultaneously.
