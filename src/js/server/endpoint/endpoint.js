module.exports = {
    getRequest() {
        return this.request;
    },

    getResponse() {
        return this.response;
    },

    getRoute() {
        if (this.implementation.route !== undefined) {
            return this.implementation.route;
        }

        return this.implementation.getRoute();
    },

    async handle() {
        const recivedRequest = await this.getRequest().recive();

        const handleResult = await this.implementation.handle({
            headers: recivedRequest.getHeaders(),
            query: recivedRequest.getQuery(),
            pathParams: recivedRequest.pathParams,
            body: recivedRequest.getBody(),
        });

        ({
            ...this.getResponse(),
            ...handleResult,
        }).send();

        return this;
    },

    getOrigin(proxy = this) {
        return {
            ...this.origin?.getOrigin(proxy),
            ...(this.origin ?? this),
            request: proxy.request,
            response: proxy.response,
            implementation: proxy.implementation,
        };
    },
};
