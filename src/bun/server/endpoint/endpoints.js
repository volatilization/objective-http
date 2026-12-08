module.exports = {
    getAll() {
        return this.all;
    },

    getRoutes() {
        const routes = {};

        for (const endpoint of this.getAll()) {
            const route = endpoint.getRoute();

            if (!routes[route.path]) {
                routes[route.path] = {};
            }

            routes[route.path][route.method] = (request) => {
                return {
                    ...endpoint,
                    request: {
                        ...endpoint.getRequest(),
                        stream: request,
                        pathParams: request.params ?? {},
                    },
                }.handle();
            };
        }

        return routes;
    },

    getOrigin(proxy = this) {
        return {
            ...this.origin?.getOrigin(proxy),
            ...(this.origin ?? this),
            all: proxy.all,
        };
    },

    init() {
        return this;
    },
};
