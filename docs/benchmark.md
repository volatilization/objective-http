# Benchmark

Measures the objective-http server under HTTP load and compares it against
an equivalent raw `Bun.serve` server (no wrapper layers), using the same
application code pattern.

The benchmark server exposes two endpoints:

- `GET /fast` — builds a per-request business object graph via object spread,
  waits asynchronously (`1000 ms` by default), then returns it as JSON;
- `GET /slow` — the same, but waits `3000 ms` by default.

Every request creates new nested objects (`--objects`, `64` by default), holds
them while the async wait is in progress, and releases them after the response
is sent. The load driver mixes `/fast` and `/slow` requests 50/50.

## Run

```bash
bun run bench
```

Each run takes about 3 minutes (15 second warmup + 180 second measurement) and
writes a JSON report to `test/benchmark/results/` (gitignored):

```bash
bun run bench -- --duration 3600
```

A short smoke run:

```bash
bun run bench -- --duration 5 --warmup 1
```

Options are passed through `--`:

| Option              | Default                  | Description                                                                            |
| ------------------- | ------------------------ | -------------------------------------------------------------------------------------- |
| `--duration`        | `180`                    | Measurement window, seconds                                                            |
| `--target`          | `lib`                    | `lib` (objective-http) or `raw` (bare `Bun.serve`) server                              |
| `--warmup`          | `15`                     | Warmup before measurement, seconds                                                     |
| `--concurrency`     | `64`                     | Concurrent in-flight requests                                                          |
| `--wait-fast`       | `1000`                   | `/fast` async wait, milliseconds                                                       |
| `--wait-slow`       | `3000`                   | `/slow` async wait, milliseconds                                                       |
| `--objects`         | `64`                     | Nested business objects per request                                                    |
| `--port`            | `8100`                   | Server port (with `--workers n` the cluster uses `<port>`..`<port>+n-1`)               |
| `--workers`         | `1`                      | Number of server processes; the load driver round-robins requests across them          |
| `--sample-interval` | `500`                    | Metrics sampling interval, ms                                                          |
| `--out`             | `test/benchmark/results` | Result JSON path                                                                       |
| `--aot-bin`         |                          | Prebuilt AOT server executable (`bun build --compile --aot`) instead of the JIT script |
| `--help`            |                          | Show all options                                                                       |

## What is measured

The server process samples itself every `--sample-interval` milliseconds:

- **CPU** — `process.cpuUsage()` deltas as a percentage of one core; values
  above `100%` mean multiple threads (GC/JIT, runtime threads) were busy.
  With `--workers > 1` the percentages of all server processes are summed.
  The average is time-weighted; median/p95/p99/peak are over interval samples.
- **Memory** — `process.memoryUsage()` fields: `rss`, `heapTotal`, `heapUsed`,
  `external`, `arrayBuffers` (bytes in the JSON report, MiB in the console).
- **Load** — completed requests, RPS, errors and request latency percentiles,
  measured by the driver process.

Each metric reports `avg`, `median`, `p95`, `p99` and `peak`. Measurement of
CPU time includes all threads of the server process. The load driver runs in a
separate process on the same machine.
