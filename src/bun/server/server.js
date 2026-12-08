/* global Bun */

module.exports = Object.freeze({
    getEndpoint() {
        return this.endpoint;
    },

    getErrorResponse() {
        return this.errorResponse;
    },

    getOptions() {
        return this.options;
    },

    getRoutes() {
        const routes = {};

        for (const [path, methods] of Object.entries(
            this.getEndpoint().getRoutes(),
        )) {
            routes[path] = {};

            for (const [method, handle] of Object.entries(methods)) {
                routes[path][method] = async (request) => {
                    try {
                        return await handle(request);
                    } catch (e) {
                        return {
                            ...this.getErrorResponse(),
                            error: e,
                        }.send();
                    }
                };
            }
        }

        return routes;
    },

    start() {
        return new Promise((resolve, reject) => {
            try {
                const instance = Bun.serve({
                    development: false,
                    ...this.getOptions(),
                    routes: this.getRoutes(),
                    fetch: (request) => {
                        return {
                            ...this.getErrorResponse(),
                            error: new Error(
                                `Endpoint for ${JSON.stringify({
                                    method: request.method,
                                    path: new URL(request.url).pathname,
                                })} not implemented`,
                                {
                                    cause: { code: 'ENDPOINT_NOT_IMPLEMENTED' },
                                },
                            ),
                        }.send();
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

    getOrigin(proxy = this) {
        return {
            ...this.origin?.getOrigin(proxy),
            ...(this.origin ?? this),
            endpoint: proxy.endpoint,
            errorResponse: proxy.errorResponse,
            options: proxy.options,
        };
    },
});
