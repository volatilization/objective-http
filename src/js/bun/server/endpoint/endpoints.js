export default {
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

    getStateFields() {
        return ['all'];
    },

    init() {
        return this;
    },
};
