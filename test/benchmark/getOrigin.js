import serverTree from '../../src/js/server/index.js';
import adam from 'objective-gen';

const {
    request: {
        request,
        buffer: { bufferRequest, jsonBufferRequest },
    },
} = serverTree;

// Pre-refactor getOrigin (reference), reconstructed from the old mixins.
const oldRequestGetOrigin = function (proxy = this) {
    return {
        ...this.origin?.getOrigin(proxy),
        ...(this.origin ?? this),
        stream: proxy.stream,
    };
};

const oldBufferGetOrigin = function (proxy = this) {
    return {
        ...this.origin?.getOrigin(proxy),
        ...(this.origin ?? this),
        body: proxy.body,
    };
};

function buildRuntime(requestObj, bufferRequestObj, jsonBufferRequestObj) {
    const composedBuffer = { ...bufferRequestObj, origin: requestObj };
    const composedJson = { ...jsonBufferRequestObj, origin: composedBuffer };

    return {
        ...adam,
        ...composedJson,
        stream: { url: '/users/1', method: 'GET', headers: {} },
        pathParams: { id: '1' },
        body: Buffer.from('{"x":1}'),
    };
}

// New chain: adam (inline getOrigin), state derived from object data.
const newRuntime = buildRuntime(request, bufferRequest, jsonBufferRequest);

// Old chain: the same method set, but the recursive per-level getOrigin.
const oldRuntime = buildRuntime(
    { ...request, getOrigin: oldRequestGetOrigin },
    { ...bufferRequest, getOrigin: oldBufferGetOrigin },
    { ...jsonBufferRequest, getOrigin: oldBufferGetOrigin },
);

// Sanity check: both produce the same view.
if (newRuntime.getOrigin().stream.url !== oldRuntime.getOrigin().stream.url) {
    throw new Error('getOrigin sanity check failed: stream.url mismatch');
}

if (
    newRuntime.getOrigin().body.toString() !==
    oldRuntime.getOrigin().body.toString()
) {
    throw new Error('getOrigin sanity check failed: body mismatch');
}

function measure(fn, iterations) {
    for (let i = 0; i < 2000; i += 1) {
        fn();
    }

    const start = performance.now();

    for (let i = 0; i < iterations; i += 1) {
        fn();
    }

    return (performance.now() - start) / iterations;
}

function bench(label, fn, iterations, runs) {
    const samples = [];

    for (let i = 0; i < runs; i += 1) {
        samples.push(measure(fn, iterations));
    }

    samples.sort((a, b) => a - b);
    const median = samples[Math.floor(samples.length / 2)];

    console.log(
        `${label.padEnd(16)} ${(median * 1e6).toFixed(1).padStart(8)} ns/op`,
    );

    return median;
}

const iterations = 200000;
const runs = 5;
const runtime = `bun ${process.versions.bun}`;

console.log(
    `getOrigin() microbenchmark — json request chain (3 levels), ${runtime}`,
);
console.log('');

const oldMs = bench(
    'old recursive',
    () => oldRuntime.getOrigin(),
    iterations,
    runs,
);
const newMs = bench('adam', () => newRuntime.getOrigin(), iterations, runs);

console.log('');
console.log(`speedup: ${(oldMs / newMs).toFixed(2)}x`);
