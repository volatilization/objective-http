import fs from 'node:fs';

for (const file of ['.env', '.common.env']) {
    if (fs.existsSync(file)) {
        process.loadEnvFile(file);
    }
}

export default {
    $schema: 'https://unpkg.com/release-it@21/schema/release-it.json',
    git: {
        requireBranch: ['release/v*'],
        commitMessage: 'release v${version}',
        requireCleanWorkingDir: false,
        requireUpstream: false,
        commitArgs: ['--allow-empty'],
    },
    github: {
        release: true,
        tokenRef: 'RELEASE_IT_GITHUB_TOKEN',
    },
    npm: {
        publish: true,
        skipChecks: true,
    },
    hooks: {
        'before:init': ['bun run lint', 'bun run test:coverage'],
    },
};
