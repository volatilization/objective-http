export default {
    getRequest() {
        return this.request;
    },

    getResponse() {
        return this.response;
    },

    getRoute() {
        if (this.getImplementation().route !== undefined) {
            return this.getImplementation().route;
        }

        return this.getImplementation().getRoute();
    },

    getImplementation() {
        return this.implementation;
    },

    async handle() {
        const receivedRequest = await this.getRequest().receive();

        const handleResult = await this.getImplementation().handle({
            headers: receivedRequest.getHeaders(),
            query: receivedRequest.getQuery(),
            pathParams: receivedRequest.pathParams,
            body: receivedRequest.getBody(),
        });

        const response = { ...this.getResponse(), ...handleResult };

        return response.send();
    },
};
