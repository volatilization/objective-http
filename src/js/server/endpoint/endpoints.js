module.exports = {
    getAll() {
        return this.all;
    },

    getCompiled() {
        return this.getAll().map((endpoint) => {
            const route = endpoint.getRoute();

            return {
                endpoint,
                method: route.method,
                segments: route.path.split('/').filter(Boolean),
            };
        });
    },

    getCurrentEndpoint() {
        const route = this.getRequest().getRoute();
        const routePath = route.path.split('/').filter(Boolean);
        const compiled = this.compiled ?? this.getCompiled();

        for (const { endpoint, method, segments } of compiled) {
            if (method !== route.method) {
                continue;
            }

            if (segments.length !== routePath.length) {
                continue;
            }

            const pathParams = {};
            let matches = true;

            for (let j = 0; j < routePath.length; j++) {
                const segment = segments[j];

                if (segment.startsWith(':')) {
                    const value = routePath[j];
                    pathParams[segment.substring(1)] = value.includes('%')
                        ? decodeURIComponent(value)
                        : value;
                } else if (segment !== routePath[j]) {
                    matches = false;
                    break;
                }
            }

            if (matches) {
                return {
                    ...endpoint,
                    request: {
                        ...endpoint.getRequest(),
                        pathParams,
                    },
                };
            }
        }

        return null;
    },

    async handle(currentEndpoint = this.getCurrentEndpoint()) {
        if (!currentEndpoint) {
            throw new Error(
                `Endpoint for ${JSON.stringify(this.getRequest().getRoute())} not implemented`,
                {
                    cause: { code: 'ENDPOINT_NOT_IMPLEMENTED' },
                },
            );
        }

        await {
            ...currentEndpoint,
            request: {
                ...currentEndpoint.getRequest(),
                stream: this.getRequest().getStream(),
            },
            response: {
                ...currentEndpoint.getResponse(),
                stream: this.getResponse().getStream(),
            },
        }.handle();

        return this;
    },

    getOrigin(proxy = this) {
        return {
            ...this.origin?.getOrigin(proxy),
            ...(this.origin ?? this),
            all: proxy.all,
        };
    },

    init() {
        if (!this.compiled) {
            this.compiled = this.getCompiled();
        }

        return this;
    },
};
