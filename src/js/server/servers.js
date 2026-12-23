export default Object.freeze({
    getThreads() {
        return this.threads ?? this.getOptions().threads;
    },

    async start() {
        const started = [];

        try {
            for (let i = 0; i < this.getThreads(); i++) {
                const startedServer = await this.getOrigin({
                    ...this,
                    options: { ...this.getOptions(), reusePort: true },
                }).start();
                started.push(startedServer);
            }
        } catch (e) {
            await this.stopStarted(started);

            throw new Error('Servers initializing error', {
                cause: { error: e, code: 'SERVERS_INIT_FAIL' },
            });
        }

        return { ...this, instance: started };
    },

    async stop() {
        return this.stopStarted(this.instance ?? []);
    },

    async stopStarted(started) {
        try {
            for (const startedServer of started) {
                await startedServer.stop();
            }

            return { ...this, instance: undefined };
        } catch (e) {
            throw new Error('Servers shutdown error', {
                cause: { error: e, code: 'SERVERS_SHUTDOWN_FAIL' },
            });
        }
    },
});
