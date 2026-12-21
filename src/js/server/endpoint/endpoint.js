export default {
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
        const receivedRequest = await this.getRequest().receive();

        const handleResult = await this.implementation.handle({
            headers: receivedRequest.getHeaders(),
            query: receivedRequest.getQuery(),
            pathParams: receivedRequest.pathParams,
            body: receivedRequest.getBody(),
        });

        const response = { ...this.getResponse() };

        if (handleResult.status !== undefined) {
            response.status = handleResult.status;
        }

        if (handleResult.headers !== undefined) {
            response.headers = handleResult.headers;
        }

        if (handleResult.body !== undefined) {
            response.body = handleResult.body;
        }

        response.send();

        return this;
    },

    getStateFields() {
        return ['request', 'response', 'implementation'];
    },
};
