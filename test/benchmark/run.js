import { parseArgs, parseNumber } from './args.js';
import { summarizeValues } from './stats.js';

const MIB = 1024 * 1024;
const DEFAULT_PORT = 8100;
const REPO_ROOT = `${import.meta.dir}/../..`;

function sleep(ms) {
    return new Promise((resolve) => {
        setTimeout(resolve, ms);
    });
}

async function sleepUntil(deadline) {
    while (true) {
        const remaining = deadline - performance.now();

        if (remaining <= 0) {
            return;
        }

        await sleep(Math.max(1, remaining));
    }
}

function withTimeout(promise, ms, message) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            reject(new Error(message));
        }, ms);

        promise.then(
            (value) => {
                clearTimeout(timer);
                resolve(value);
            },
            (error) => {
                clearTimeout(timer);
                reject(error);
            },
        );
    });
}

function resolveExecutable(args) {
    if (args['aot-bin']) {
        return { executable: args['aot-bin'], script: false };
    }

    if (args['bun-bin']) {
        return { executable: args['bun-bin'], script: true };
    }

    return {
        executable: process.versions.bun ? process.execPath : 'bun',
        script: true,
    };
}

function printHelp() {
    console.log(`Usage: bun test/benchmark/run.js [options]

Runs the benchmark server in a child process and generates HTTP load against
its /fast and /slow endpoints. Both endpoints create a new business object
graph via object spread on every request, wait asynchronously, then respond
with JSON.

Options:
  --target <lib|raw>      objective-http wrapper or raw Bun.serve baseline
  --duration <seconds>    Measurement window (default: 180)
  --warmup <seconds>      Warmup before measurement (default: 15)
  --concurrency <n>       Concurrent in-flight requests (default: 64)
  --wait-fast <ms>        /fast async wait (default: 1000)
  --wait-slow <ms>        /slow async wait (default: 3000)
  --objects <n>           Nested business objects per request (default: 64)
  --port <n>              Server port (default: ${DEFAULT_PORT}; with --workers n
                          the cluster uses ports <n>..<n>+workers-1)
  --workers <n>           Server processes (default: 1); the load driver
                          round-robins requests across them
  --sample-interval <ms>  Server metrics sampling interval (default: 500)
  --out <path>            Result JSON path (default: test/benchmark/results/...)
  --bun-bin <path>        Bun executable override (runs the server script with it)
  --aot-bin <path>        Run a prebuilt AOT executable of the server instead
  --help                  Show this help

Examples:
  bun run bench
  bun run bench -- --duration 3600
  bun run bench -- --duration 5 --warmup 1`);
}

function formatStats(stats, digits, scale = 1) {
    return [
        `avg ${(stats.avg / scale).toFixed(digits)}`,
        `median ${(stats.median / scale).toFixed(digits)}`,
        `p95 ${(stats.p95 / scale).toFixed(digits)}`,
        `p99 ${(stats.p99 / scale).toFixed(digits)}`,
        `peak ${(stats.peak / scale).toFixed(digits)}`,
    ].join(' | ');
}

function formatReport(report) {
    const { meta, load, server } = report;
    const runtime = meta.serverRuntime;
    const lines = [];

    lines.push(
        `server: bun ${runtime.bun ?? '-'} | target: ${meta.target} (${meta.implementation})${meta.workers > 1 ? ` x${meta.workers}` : ''}`,
    );
    lines.push(
        `config: duration ${meta.durationSec}s | warmup ${meta.warmupSec}s | concurrency ${meta.concurrency} | wait ${meta.waitFastMs}/${meta.waitSlowMs}ms | objects ${meta.objects} | workers ${meta.workers} | sample ${meta.sampleIntervalMs}ms`,
    );
    lines.push(
        `requests: ${load.requests} (${load.rps.toFixed(2)} req/s) | ok ${load.successes} | errors ${load.errors} | warmup errors ${load.warmupErrors}`,
    );
    lines.push(`latency ms: ${formatStats(load.latencyMs, 2)}`);
    lines.push(
        `CPU %${meta.workers > 1 ? ` (sum of ${meta.workers} processes)` : ' (one core)'}: ${formatStats(server.cpuPercent, 2)}`,
    );
    lines.push('memory MiB:');

    const memoryLabels = [
        ['rss', 'rss'],
        ['heapTotal', 'heapTotal'],
        ['heapUsed', 'heapUsed'],
        ['external', 'external'],
        ['arrayBuffers', 'arrayBuffers'],
    ];

    for (const [key, label] of memoryLabels) {
        lines.push(
            `  ${label.padEnd(12)} ${formatStats(server.memory[key], 2, MIB)}`,
        );
    }

    if (load.firstError) {
        lines.push(`first error: ${load.firstError}`);
    }

    return lines.join('\n');
}

async function terminateChild(proc, hasExited) {
    if (!proc || hasExited()) {
        return;
    }

    proc.kill();

    for (let i = 0; i < 20 && !hasExited(); i++) {
        await sleep(100);
    }

    if (!hasExited()) {
        proc.kill('SIGKILL');

        for (let i = 0; i < 20 && !hasExited(); i++) {
            await sleep(100);
        }
    }
}

async function main() {
    const args = parseArgs(process.argv.slice(2));

    if (args.help) {
        printHelp();
        return;
    }

    const durationSec = parseNumber('duration', args.duration ?? 180, {
        min: 1,
    });
    const target = args.target ?? 'lib';

    if (target !== 'lib' && target !== 'raw') {
        throw new Error(`Unsupported --target: ${target}`);
    }
    const warmupSec = parseNumber('warmup', args.warmup ?? 15, { min: 0 });
    const concurrency = parseNumber('concurrency', args.concurrency ?? 64, {
        min: 1,
        integer: true,
    });
    const waitFast = parseNumber('wait-fast', args['wait-fast'] ?? 1000, {
        min: 0,
        integer: true,
    });
    const waitSlow = parseNumber('wait-slow', args['wait-slow'] ?? 3000, {
        min: 0,
        integer: true,
    });
    const objects = parseNumber('objects', args.objects ?? 64, {
        min: 0,
        integer: true,
    });
    const port = parseNumber('port', args.port ?? DEFAULT_PORT, {
        min: 1,
        integer: true,
    });
    const workers = parseNumber('workers', args.workers ?? 1, {
        min: 1,
        integer: true,
    });
    const sampleInterval = parseNumber(
        'sample-interval',
        args['sample-interval'] ?? 500,
        { min: 10, integer: true },
    );
    const executable = resolveExecutable(args);
    const serverPath = `${import.meta.dir}/server.js`;
    const durationMs = durationSec * 1000;
    const warmupMs = warmupSec * 1000;
    const serverArgs = [
        ...(executable.script ? [serverPath] : []),
        '--target',
        target,
        '--port',
        String(port),
        '--wait-fast',
        String(waitFast),
        '--wait-slow',
        String(waitSlow),
        '--objects',
        String(objects),
        '--sample-interval',
        String(sampleInterval),
        '--workers',
        String(workers),
    ];

    console.log(
        `starting ${target === 'raw' ? 'raw Bun.serve' : 'objective-http'} benchmark server (${workers} process${workers > 1 ? 'es' : ''}) with ${executable.executable}`,
    );

    const startedAt = Date.now();

    let proc;

    try {
        proc = Bun.spawn([executable.executable, ...serverArgs], {
            cwd: REPO_ROOT,
            env: process.env,
            stdin: 'pipe',
            stdout: 'pipe',
            stderr: 'inherit',
        });
    } catch (error) {
        console.error(error?.stack ?? error);
        process.exitCode = 1;
        return;
    }

    let childExited = false;
    let readySettled = false;
    let resultSettled = false;
    let readyResolve;
    let readyReject;
    let resultResolve;
    let resultReject;
    const readyPromise = new Promise((resolve, reject) => {
        readyResolve = resolve;
        readyReject = reject;
    });
    const resultPromise = new Promise((resolve, reject) => {
        resultResolve = resolve;
        resultReject = reject;
    });

    readyPromise.catch(() => {});
    resultPromise.catch(() => {});

    proc.exited.then(() => {
        childExited = true;

        const details = `code=${proc.exitCode}, signal=${proc.signalCode}`;

        if (!readySettled) {
            readySettled = true;
            readyReject(
                new Error(`benchmark server exited before ready (${details})`),
            );
        }

        if (!resultSettled) {
            resultSettled = true;
            resultReject(
                new Error(`benchmark server exited before result (${details})`),
            );
        }
    });

    const onSignal = (signal) => {
        proc.kill();
        process.exit(signal === 'SIGINT' ? 130 : 143);
    };

    process.once('SIGINT', onSignal);
    process.once('SIGTERM', onSignal);

    let stdoutBuffer = '';
    const decoder = new TextDecoder();

    (async () => {
        for await (const chunk of proc.stdout) {
            stdoutBuffer += decoder.decode(chunk, { stream: true });

            let newline;

            while ((newline = stdoutBuffer.indexOf('\n')) !== -1) {
                const line = stdoutBuffer.slice(0, newline).trim();
                stdoutBuffer = stdoutBuffer.slice(newline + 1);

                if (!line) {
                    continue;
                }

                if (line.startsWith('BENCH_READY ')) {
                    if (!readySettled) {
                        readySettled = true;
                        readyResolve(
                            JSON.parse(line.slice('BENCH_READY '.length)),
                        );
                    }

                    continue;
                }

                if (line.startsWith('BENCH_STARTED')) {
                    continue;
                }

                if (line.startsWith('BENCH_RESULT ')) {
                    if (!resultSettled) {
                        resultSettled = true;
                        resultResolve(
                            JSON.parse(line.slice('BENCH_RESULT '.length)),
                        );
                    }

                    continue;
                }

                console.log(`[server] ${line}`);
            }
        }
    })().catch(() => {});

    try {
        const ready = await withTimeout(
            readyPromise,
            20000,
            'Timed out waiting for benchmark server to start',
        );

        const baseUrls = ready.urls ?? [ready.url];
        let nextUrl = 0;
        const measureStart = performance.now() + warmupMs;
        const endAt = measureStart + durationMs;
        const latencies = [];
        let nextIndex = 0;
        let successes = 0;
        let errors = 0;
        let warmupErrors = 0;
        let firstError = null;
        let startSent = false;

        const sendStart = () => {
            if (!startSent) {
                startSent = true;
                proc.stdin.write('start\n');
                proc.stdin.flush();
            }
        };

        const recordError = (error) => {
            if (!firstError) {
                firstError =
                    error instanceof Error ? error.message : String(error);
            }
        };

        const worker = async () => {
            while (true) {
                const now = performance.now();

                if (now >= endAt) {
                    return;
                }

                const requestPath = nextIndex++ % 2 === 0 ? '/fast' : '/slow';
                const url = `${baseUrls[nextUrl++ % baseUrls.length]}${requestPath}`;
                const startedRequestAt = performance.now();

                try {
                    const response = await fetch(url, {
                        signal: AbortSignal.timeout(
                            Math.max(10000, waitSlow + 10000),
                        ),
                    });

                    await response.arrayBuffer();

                    const finishedAt = performance.now();

                    if (finishedAt < measureStart) {
                        if (response.status !== 200) {
                            warmupErrors++;
                            recordError(
                                new Error(
                                    `HTTP ${response.status} for ${requestPath}`,
                                ),
                            );
                        }

                        continue;
                    }

                    if (finishedAt > endAt) {
                        continue;
                    }

                    if (response.status === 200) {
                        successes++;
                        latencies.push(finishedAt - startedRequestAt);
                    } else {
                        errors++;
                        recordError(
                            new Error(
                                `HTTP ${response.status} for ${requestPath}`,
                            ),
                        );
                    }
                } catch (error) {
                    const finishedAt = performance.now();

                    if (finishedAt < measureStart) {
                        warmupErrors++;
                        recordError(error);
                    } else if (finishedAt <= endAt) {
                        errors++;
                        recordError(error);
                    }
                }
            }
        };

        const loadWorkers = [];

        if (warmupMs > 0) {
            for (let i = 0; i < concurrency; i++) {
                loadWorkers.push(worker());
            }

            await sleepUntil(measureStart);
            sendStart();
        } else {
            sendStart();

            for (let i = 0; i < concurrency; i++) {
                loadWorkers.push(worker());
            }
        }

        await sleepUntil(endAt);
        proc.stdin.write('stop\n');
        proc.stdin.flush();
        await Promise.all(loadWorkers);

        const serverResult = await withTimeout(
            resultPromise,
            15000,
            'Timed out waiting for benchmark server result',
        );

        await terminateChild(proc, () => childExited);
        process.removeListener('SIGINT', onSignal);
        process.removeListener('SIGTERM', onSignal);

        const requests = successes + errors;
        const load = {
            requests,
            successes,
            errors,
            warmupErrors,
            rps: successes / durationSec,
            latencyMs: summarizeValues(latencies),
            firstError,
        };
        const report = {
            meta: {
                target,
                implementation:
                    target === 'raw'
                        ? 'raw Bun.serve'
                        : 'objective-http (Bun.serve)',
                startedAt: new Date(startedAt).toISOString(),
                durationSec,
                warmupSec,
                concurrency,
                waitFastMs: waitFast,
                waitSlowMs: waitSlow,
                objects,
                port,
                workers,
                sampleIntervalMs: sampleInterval,
                driverRuntime: {
                    bun: process.versions.bun ?? null,
                },
                serverRuntime: serverResult.runtime,
            },
            load,
            server: serverResult.summary,
            samples: serverResult.samples,
        };
        const timestamp = report.meta.startedAt.replace(/[:.]/g, '-');
        const outPath = args.out
            ? args.out.startsWith('/')
                ? args.out
                : `${REPO_ROOT}/${args.out}`
            : `${import.meta.dir}/results/${target}${workers > 1 ? `-x${workers}` : ''}-${timestamp}.json`;

        await Bun.write(outPath, JSON.stringify(report, null, 2));

        console.log(formatReport(report));
        console.log(`result: ${outPath}`);
    } catch (error) {
        await terminateChild(proc, () => childExited);
        throw error;
    }
}

main().catch((error) => {
    console.error(error?.stack ?? error);
    process.exitCode = 1;
});
