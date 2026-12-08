function parseArgs(argv) {
    const args = {};

    for (let i = 0; i < argv.length; i++) {
        const token = argv[i];

        if (token === '--help' || token === '-h') {
            args.help = true;
            continue;
        }

        if (!token.startsWith('--')) {
            throw new Error(`Unexpected argument: ${token}`);
        }

        const equals = token.indexOf('=');

        if (equals !== -1) {
            args[token.slice(2, equals)] = token.slice(equals + 1);
            continue;
        }

        const value = argv[++i];

        if (value === undefined) {
            throw new Error(`Missing value for ${token}`);
        }

        args[token.slice(2)] = value;
    }

    return args;
}

function parseNumber(name, value, { min = 0, integer = false } = {}) {
    const parsed = Number(value);

    if (
        !Number.isFinite(parsed) ||
        parsed < min ||
        (integer && !Number.isInteger(parsed))
    ) {
        throw new Error(`Invalid --${name}: ${value}`);
    }

    return parsed;
}

export { parseArgs, parseNumber };
