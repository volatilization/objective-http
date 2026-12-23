import { parseArgs, parseNumber } from './args.js';
import { createApp } from './app.js';
import { createRawApp } from './raw-app.js';
import { summarizeSamples } from './stats.js';

const args = parseArgs(process.argv.slice(2));
const target = args.target ?? 'lib';

if (target !== 'lib' && target !== 'raw') {
    throw new Error(`Unsupported --target: ${target}`);
}

const port = parseNumber('port', args.port ?? 8100, {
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
const sampleInterval = parseNumber(
    'sample-interval',
    args['sample-interval'] ?? 500,
    { min: 10, integer: true },
);
const workers = parseNumber('workers', args.workers ?? 1, {
    min: 1,
    integer: true,
});
const isClusterChild = Boolean(args['cluster-child']);

const app =
    target === 'raw'
        ? createRawApp({ port, waitFast, waitSlow, objects })
        : createApp({ port, waitFast, waitSlow, objects });

let runningServer;
let sampleTimer;
let samples = [];
let samplingStartedAt = 0;
let lastSampleAt = 0;
let lastCpu;

function takeSample() {
    const now = performance.now();
    const cpu = process.cpuUsage();
    const elapsedMs = now - lastSampleAt;

    if (elapsedMs <= 0 || !lastCpu) {
        lastSampleAt = now;
        lastCpu = cpu;
        return;
    }

    const cpuDeltaUs = cpu.user - lastCpu.user + (cpu.system - lastCpu.system);
    const memory = process.memoryUsage();

    samples.push({
        t: Math.round(now - samplingStartedAt),
        elapsedMs: Math.round(elapsedMs * 1000) / 1000,
        cpuPercent:
            Math.round((cpuDeltaUs / 1000 / elapsedMs) * 100 * 1000) / 1000,
        rss: memory.rss,
        heapTotal: memory.heapTotal,
        heapUsed: memory.heapUsed,
        external: memory.external,
        arrayBuffers: memory.arrayBuffers ?? 0,
    });

    lastSampleAt = now;
    lastCpu = cpu;
}

function startSampling() {
    if (sampleTimer) {
        return;
    }

    samples = [];
    samplingStartedAt = performance.now();
    lastSampleAt = samplingStartedAt;
    lastCpu = process.cpuUsage();
    sampleTimer = setInterval(takeSample, sampleInterval);
}

function stopSampling() {
    if (sampleTimer) {
        clearInterval(sampleTimer);
        sampleTimer = undefined;
    }

    if (lastCpu) {
        takeSample();
    }

    return samples;
}

function runtimeInfo() {
    return {
        bun: process.versions.bun ?? null,
        execPath: process.execPath,
    };
}

function finish() {
    Promise.resolve(runningServer?.stop()).finally(() => {
        process.exit(0);
    });

    setTimeout(() => {
        process.exit(0);
    }, 1500);
}

async function sendResult() {
    const captured = stopSampling();
    const result = {
        target,
        runtime: runtimeInfo(),
        config: {
            port,
            waitFast,
            waitSlow,
            objects,
            sampleInterval,
        },
        samples: captured,
        summary: summarizeSamples(captured),
    };

    await Bun.write(Bun.stdout, `BENCH_RESULT ${JSON.stringify(result)}\n`);

    finish();
}

async function handleCommand(command) {
    if (command === 'start') {
        startSampling();
        await Bun.write(Bun.stdout, 'BENCH_STARTED\n');
        return;
    }

    if (command === 'stop') {
        await sendResult();
    }
}

// Multi-process cluster: Bun.serve is single-threaded per process, so the
// "4 threads" variant is N independent server processes, one port each.
// The parent relays stdin commands to every child, merges their samples
// (CPU percent and memory are summed across children) and prints one
// combined BENCH_READY/BENCH_RESULT for the load driver.
async function runCluster() {
    const children = [];

    for (let i = 0; i < workers; i++) {
        const childArgs = [
            import.meta.path,
            '--target',
            target,
            '--port',
            String(port + i),
            '--wait-fast',
            String(waitFast),
            '--wait-slow',
            String(waitSlow),
            '--objects',
            String(objects),
            '--sample-interval',
            String(sampleInterval),
            '--cluster-child',
            '1',
        ];

        children.push({
            proc: Bun.spawn([process.execPath, ...childArgs], {
                cwd: process.cwd(),
                env: process.env,
                stdin: 'pipe',
                stdout: 'pipe',
                stderr: 'inherit',
            }),
            port: port + i,
        });
    }

    const killAll = () => {
        for (const child of children) {
            child.proc.kill();
        }
    };

    process.once('SIGINT', () => {
        killAll();
        process.exit(130);
    });
    process.once('SIGTERM', () => {
        killAll();
        process.exit(143);
    });

    const childExited = async (child) => {
        await child.proc.exited;
        return `code=${child.proc.exitCode}, signal=${child.proc.signalCode}`;
    };

    // One continuous reader per child: resolves the ready promise on the
    // first BENCH_READY line and keeps collecting lines until the child
    // exits (BENCH_RESULT, logs).
    const pumpChild = (child) => {
        child.messages = [];
        child.ready = new Promise((resolve, reject) => {
            (async () => {
                const decoder = new TextDecoder();
                let buffer = '';

                for await (const chunk of child.proc.stdout) {
                    buffer += decoder.decode(chunk, { stream: true });

                    let newline;

                    while ((newline = buffer.indexOf('\n')) !== -1) {
                        const line = buffer.slice(0, newline).trim();
                        buffer = buffer.slice(newline + 1);

                        if (!line) {
                            continue;
                        }

                        if (
                            !child.readyResolved &&
                            line.startsWith('BENCH_READY ')
                        ) {
                            child.readyResolved = true;
                            resolve(
                                JSON.parse(line.slice('BENCH_READY '.length)),
                            );
                            continue;
                        }

                        child.messages.push(line);
                    }
                }

                if (!child.readyResolved) {
                    reject(
                        new Error(
                            `cluster child on port ${child.port} exited before ready (${await childExited(child)})`,
                        ),
                    );
                }
            })().catch(reject);
        });
        child.ready.catch(() => {});
    };

    for (const child of children) {
        pumpChild(child);
    }

    const readyMessages = await Promise.all(
        children.map((child) => child.ready),
    );

    await Bun.write(
        Bun.stdout,
        `BENCH_READY ${JSON.stringify({
            urls: readyMessages.map((ready) => ready.url),
            pids: readyMessages.map((ready) => ready.pid),
        })}\n`,
    );

    const command = (name) => {
        for (const child of children) {
            child.proc.stdin.write(`${name}\n`);
            child.proc.stdin.flush();
        }
    };

    const decoder = new TextDecoder();
    let stdinBuffer = '';
    let stopReceived = false;

    for await (const chunk of Bun.stdin.stream()) {
        stdinBuffer += decoder.decode(chunk, { stream: true });

        let newline;

        while ((newline = stdinBuffer.indexOf('\n')) !== -1) {
            const line = stdinBuffer.slice(0, newline).trim();
            stdinBuffer = stdinBuffer.slice(newline + 1);

            if (!line) {
                continue;
            }

            if (line === 'start' || line === 'stop') {
                command(line);

                if (line === 'stop') {
                    stopReceived = true;
                }

                continue;
            }

            console.error(`[cluster] unexpected command: ${line}`);
        }

        if (stopReceived) {
            break;
        }
    }

    // Wait for every child to finish after 'stop'.
    await Promise.all(children.map((child) => child.proc.exited));

    const drainedMessages = children.flatMap((child) => child.messages);

    const results = drainedMessages
        .filter((line) => line.startsWith('BENCH_RESULT '))
        .map((line) => JSON.parse(line.slice('BENCH_RESULT '.length)));

    if (results.length !== workers) {
        console.error(
            `[cluster] got ${results.length} of ${workers} child results`,
        );
    }

    const sampleCount = Math.min(
        ...results.map((result) => result.samples.length),
    );
    const mergedSamples = [];

    for (let i = 0; i < sampleCount; i++) {
        const first = results[0].samples[i];
        const merged = {
            ...first,
            cpuPercent: 0,
            rss: 0,
            heapTotal: 0,
            heapUsed: 0,
            external: 0,
            arrayBuffers: 0,
        };

        for (const result of results) {
            const sample = result.samples[i];
            merged.cpuPercent += sample.cpuPercent;
            merged.rss += sample.rss;
            merged.heapTotal += sample.heapTotal;
            merged.heapUsed += sample.heapUsed;
            merged.external += sample.external;
            merged.arrayBuffers += sample.arrayBuffers ?? 0;
        }

        merged.cpuPercent = Math.round(merged.cpuPercent * 1000) / 1000;
        mergedSamples.push(merged);
    }

    const merged = {
        target,
        runtime: results[0].runtime,
        config: { ...results[0].config, workers },
        samples: mergedSamples,
        summary: summarizeSamples(mergedSamples),
    };

    await Bun.write(Bun.stdout, `BENCH_RESULT ${JSON.stringify(merged)}\n`);

    killAll();
    process.exit(0);
}

if (workers > 1 && !isClusterChild) {
    runCluster().catch((error) => {
        console.error(error?.stack ?? error);
        process.exit(1);
    });
} else {
    app.start()
        .then(async (started) => {
            runningServer = started;

            await Bun.write(
                Bun.stdout,
                `BENCH_READY ${JSON.stringify({
                    url: `http://127.0.0.1:${port}`,
                    pid: process.pid,
                })}\n`,
            );
        })
        .catch((error) => {
            console.error(error);
            process.exit(1);
        });

    const decoder = new TextDecoder();
    let stdinBuffer = '';

    for await (const chunk of Bun.stdin.stream()) {
        stdinBuffer += decoder.decode(chunk, { stream: true });

        let newline;

        while ((newline = stdinBuffer.indexOf('\n')) !== -1) {
            const line = stdinBuffer.slice(0, newline).trim();
            stdinBuffer = stdinBuffer.slice(newline + 1);

            if (line) {
                await handleCommand(line);
            }
        }
    }

    finish();
}
