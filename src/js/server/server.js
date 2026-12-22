export default Object.freeze({
    getEndpoint() {
        return this.endpoint;
    },

    getErrorResponse() {
        return this.errorResponse;
    },

    getOptions() {
        return this.options;
    },

    start() {
        return new Promise((resolve, reject) => {
            try {
                const instance = Bun.serve({
                    development: false,
                    ...this.getOptions(),
                    routes: this.getEndpoint().getRoutes(),
                    fetch: (request) => {
                        throw new Error(
                            `Endpoint for ${JSON.stringify({
                                method: request.method,
                                url: request.url,
                            })} not implemented`,
                            {
                                cause: {
                                    code: 'ENDPOINT_NOT_IMPLEMENTED',
                                },
                            },
                        );
                    },
                    error: (error) => {
                        return { ...this.getErrorResponse(), error }.send();
                    },
                });

                resolve({ ...this, instance });
            } catch (e) {
                reject(
                    new Error('Server initializing error', {
                        cause: { error: e, code: 'SERVER_INIT_FAIL' },
                    }),
                );
            }
        });
    },

    stop() {
        return new Promise((resolve, reject) => {
            try {
                this.instance.stop(true);

                resolve({ ...this, instance: undefined });
            } catch (e) {
                reject(
                    new Error('Server shutdown error', {
                        cause: { error: e, code: 'SERVER_SHUTDOWN_FAIL' },
                    }),
                );
            }
        });
    },
});
