import { parseArgs, parseNumber } from './args.js';
import { createApp } from './app.js';
import { summarizeSamples } from './stats.js';

const args = parseArgs(process.argv.slice(2));
const target = args.target ?? 'node';

if (target !== 'node' && target !== 'bun') {
    throw new Error(`Unsupported --target: ${target}`);
}

if (target === 'bun' && !process.versions.bun) {
    throw new Error('Target "bun" must be started with the bun runtime');
}

const port = parseNumber(
    'port',
    args.port ?? (target === 'bun' ? 8101 : 8100),
    { min: 1, integer: true },
);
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

const app = createApp({
    target,
    port,
    waitFast,
    waitSlow,
    objects,
});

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
        node: process.versions.node ?? null,
        bun: process.versions.bun ?? null,
        v8: process.versions.v8 ?? null,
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

function sendResult() {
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

    process.stdout.write(`BENCH_RESULT ${JSON.stringify(result)}\n`, () => {
        finish();
    });
}

function handleCommand(command) {
    if (command === 'start') {
        startSampling();
        process.stdout.write('BENCH_STARTED\n');
        return;
    }

    if (command === 'stop') {
        sendResult();
    }
}

let stdinBuffer = '';

process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
    stdinBuffer += chunk;

    let newline;

    while ((newline = stdinBuffer.indexOf('\n')) !== -1) {
        const line = stdinBuffer.slice(0, newline).trim();
        stdinBuffer = stdinBuffer.slice(newline + 1);

        if (line) {
            handleCommand(line);
        }
    }
});
process.stdin.on('end', () => {
    finish();
});
process.on('SIGTERM', () => {
    finish();
});
process.on('SIGINT', () => {
    finish();
});

app.start()
    .then((started) => {
        runningServer = started;

        process.stdout.write(
            `BENCH_READY ${JSON.stringify({
                target,
                url: `http://127.0.0.1:${port}`,
                pid: process.pid,
            })}\n`,
        );
    })
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
