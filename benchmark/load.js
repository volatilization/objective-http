const autocannon = require('autocannon');

const url = process.env.BENCH_URL ?? 'http://localhost:3000';
const path = process.env.BENCH_PATH ?? '/test';
const connections = Number(process.env.CONNECTIONS ?? 100);
const duration = Number(process.env.DURATION ?? 10);
const pipelining = Number(process.env.PIPELINING ?? 1);
const workers = Number(process.env.WORKERS ?? 4);

const instance = autocannon(
    {
        url,
        connections,
        duration,
        pipelining,
        workers,
        requests: [{ method: 'GET', path }],
    },
    (error, result) => {
        if (error) {
            console.error(error);
            process.exit(1);
        }

        console.log(
            JSON.stringify(
                {
                    url,
                    path,
                    connections,
                    duration,
                    pipelining,
                    workers,
                    requests: result.requests,
                    latency: result.latency,
                    throughput: result.throughput,
                    errors: result.errors,
                    timeouts: result.timeouts,
                    '2xx': result['2xx'],
                    non2xx: result.non2xx,
                },
                null,
                4,
            ),
        );

        process.exit(result.errors + result.timeouts > 0 ? 1 : 0);
    },
);

process.once('SIGINT', () => {
    instance.stop();
});
