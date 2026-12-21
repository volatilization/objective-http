import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, parseNumber } from './args.js';
import { summarizeValues } from './stats.js';

const MIB = 1024 * 1024;
const TARGETS = {
    node: { implementation: 'node:http', defaultPort: 8100 },
    bun: { implementation: 'Bun.serve', defaultPort: 8101 },
};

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

function resolveExecutable(target, args) {
    const currentIsBun = Boolean(process.versions.bun);

    if (target === 'bun') {
        if (args['bun-bin']) {
            return args['bun-bin'];
        }

        return currentIsBun ? process.execPath : 'bun';
    }

    if (args['node-bin']) {
        return args['node-bin'];
    }

    return currentIsBun ? 'node' : process.execPath;
}

function printHelp() {
    console.log(`Usage: node test/benchmark/run.js --target <node|bun> [options]

Runs the benchmark server in a child process and generates HTTP load against
its /fast and /slow endpoints. Both endpoints create a new business object
graph via object spread on every request, wait asynchronously, then respond
with JSON.

Options:
  --target <node|bun>     Server implementation and runtime to benchmark
  --duration <seconds>    Measurement window (default: 180)
  --warmup <seconds>      Warmup before measurement (default: 15)
  --concurrency <n>       Concurrent in-flight requests (default: 64)
  --wait-fast <ms>        /fast async wait (default: 1000)
  --wait-slow <ms>        /slow async wait (default: 3000)
  --objects <n>           Nested business objects per request (default: 64)
  --port <n>              Server port (default: 8100 node, 8101 bun)
  --sample-interval <ms>  Server metrics sampling interval (default: 500)
  --out <path>            Result JSON path (default: test/benchmark/results/...)
  --node-bin <path>       Node executable override
  --bun-bin <path>        Bun executable override
  --help                  Show this help

Examples:
  npm run bench:node
  npm run bench:bun
  npm run bench:node -- --duration 3600
  npm run bench:bun -- --duration 3600
  npm run bench:node -- --duration 5 --warmup 1`);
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
        `target: ${meta.target} (${meta.implementation}) | server: node ${runtime.node ?? '-'}${runtime.bun ? ` / bun ${runtime.bun}` : ''}`,
    );
    lines.push(
        `config: duration ${meta.durationSec}s | warmup ${meta.warmupSec}s | concurrency ${meta.concurrency} | wait ${meta.waitFastMs}/${meta.waitSlowMs}ms | objects ${meta.objects} | sample ${meta.sampleIntervalMs}ms`,
    );
    lines.push(
        `requests: ${load.requests} (${load.rps.toFixed(2)} req/s) | ok ${load.successes} | errors ${load.errors} | warmup errors ${load.warmupErrors}`,
    );
    lines.push(`latency ms: ${formatStats(load.latencyMs, 2)}`);
    lines.push(`CPU % (one core): ${formatStats(server.cpuPercent, 2)}`);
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

async function terminateChild(child, exited) {
    if (!child || exited()) {
        return;
    }

    child.kill('SIGTERM');

    for (let i = 0; i < 20 && !exited(); i++) {
        await sleep(100);
    }

    if (!exited()) {
        child.kill('SIGKILL');

        for (let i = 0; i < 20 && !exited(); i++) {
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

    const target = args.target ?? 'node';

    if (!TARGETS[target]) {
        throw new Error(`Unsupported --target: ${target}`);
    }

    const durationSec = parseNumber('duration', args.duration ?? 180, {
        min: 1,
    });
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
    const port = parseNumber('port', args.port ?? TARGETS[target].defaultPort, {
        min: 1,
        integer: true,
    });
    const sampleInterval = parseNumber(
        'sample-interval',
        args['sample-interval'] ?? 500,
        { min: 10, integer: true },
    );
    const executable = resolveExecutable(target, args);
    const serverPath = path.join(import.meta.dirname, 'server.js');
    const durationMs = durationSec * 1000;
    const warmupMs = warmupSec * 1000;
    const serverArgs = [
        serverPath,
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
    ];

    console.log(
        `starting ${target} (${TARGETS[target].implementation}) with ${executable}`,
    );

    const startedAt = Date.now();
    const child = spawn(executable, serverArgs, {
        cwd: path.join(import.meta.dirname, '..', '..'),
        env: process.env,
        stdio: ['pipe', 'pipe', 'inherit'],
    });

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

    const onSignal = (signal) => {
        child.kill('SIGTERM');
        process.exit(signal === 'SIGINT' ? 130 : 143);
    };

    process.once('SIGINT', onSignal);
    process.once('SIGTERM', onSignal);

    child.on('exit', (code, signal) => {
        childExited = true;

        if (!readySettled) {
            readySettled = true;
            readyReject(
                new Error(
                    `benchmark server exited before ready (code=${code}, signal=${signal})`,
                ),
            );
        }

        if (!resultSettled) {
            resultSettled = true;
            resultReject(
                new Error(
                    `benchmark server exited before result (code=${code}, signal=${signal})`,
                ),
            );
        }
    });

    child.on('error', (error) => {
        if (!readySettled) {
            readySettled = true;
            readyReject(error);
        }

        if (!resultSettled) {
            resultSettled = true;
            resultReject(error);
        }
    });

    let stdoutBuffer = '';

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
        stdoutBuffer += chunk;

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
                    readyResolve(JSON.parse(line.slice('BENCH_READY '.length)));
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
    });

    try {
        const ready = await withTimeout(
            readyPromise,
            20000,
            'Timed out waiting for benchmark server to start',
        );

        const baseUrl = ready.url;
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
                child.stdin.write('start\n');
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
                const startedRequestAt = performance.now();

                try {
                    const response = await fetch(`${baseUrl}${requestPath}`, {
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

        const workers = [];

        if (warmupMs > 0) {
            for (let i = 0; i < concurrency; i++) {
                workers.push(worker());
            }

            await sleepUntil(measureStart);
            sendStart();
        } else {
            sendStart();

            for (let i = 0; i < concurrency; i++) {
                workers.push(worker());
            }
        }

        await sleepUntil(endAt);
        child.stdin.write('stop\n');
        await Promise.all(workers);

        const serverResult = await withTimeout(
            resultPromise,
            15000,
            'Timed out waiting for benchmark server result',
        );

        await terminateChild(child, () => childExited);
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
                implementation: TARGETS[target].implementation,
                startedAt: new Date(startedAt).toISOString(),
                durationSec,
                warmupSec,
                concurrency,
                waitFastMs: waitFast,
                waitSlowMs: waitSlow,
                objects,
                port,
                sampleIntervalMs: sampleInterval,
                driverRuntime: {
                    node: process.versions.node ?? null,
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
            ? path.resolve(path.join(import.meta.dirname, '..', '..'), args.out)
            : path.join(
                  import.meta.dirname,
                  'results',
                  `${target}-${timestamp}.json`,
              );

        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, JSON.stringify(report, null, 2));

        console.log(formatReport(report));
        console.log(`result: ${outPath}`);
    } catch (error) {
        await terminateChild(child, () => childExited);
        throw error;
    }
}

main().catch((error) => {
    console.error(error?.stack ?? error);
    process.exitCode = 1;
});
