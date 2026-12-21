function quantile(sorted, q) {
    if (sorted.length === 0) {
        return 0;
    }

    if (sorted.length === 1) {
        return sorted[0];
    }

    const index = (sorted.length - 1) * q;
    const lower = Math.floor(index);
    const upper = Math.ceil(index);

    if (lower === upper) {
        return sorted[lower];
    }

    const weight = index - lower;

    return sorted[lower] * (1 - weight) + sorted[upper] * weight;
}

function summarizeValues(values) {
    const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);

    if (sorted.length === 0) {
        return {
            avg: 0,
            peak: 0,
            median: 0,
            p95: 0,
            p99: 0,
        };
    }

    const sum = sorted.reduce((total, value) => total + value, 0);

    return {
        avg: sum / sorted.length,
        peak: sorted[sorted.length - 1],
        median: quantile(sorted, 0.5),
        p95: quantile(sorted, 0.95),
        p99: quantile(sorted, 0.99),
    };
}

function summarizeSamples(samples) {
    const cpuPercent = summarizeValues(
        samples.map((sample) => sample.cpuPercent),
    );
    const totalCpuWeight = samples.reduce(
        (total, sample) => total + sample.elapsedMs,
        0,
    );

    if (totalCpuWeight > 0) {
        cpuPercent.avg =
            samples.reduce(
                (total, sample) => total + sample.cpuPercent * sample.elapsedMs,
                0,
            ) / totalCpuWeight;
    }

    const memoryFields = [
        'rss',
        'heapTotal',
        'heapUsed',
        'external',
        'arrayBuffers',
    ];
    const memory = {};

    for (const field of memoryFields) {
        memory[field] = summarizeValues(samples.map((sample) => sample[field]));
    }

    return {
        cpuPercent,
        memory,
    };
}

export { quantile, summarizeValues, summarizeSamples };
