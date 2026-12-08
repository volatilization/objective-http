export default {
    getStatus() {
        return this.status;
    },

    getHeaders() {
        return this.headers;
    },

    getBody() {
        return this.body;
    },

    send() {
        return new Response(this.getBody(), {
            status: this.getStatus(),
            headers: this.getHeaders(),
        });
    },

    getStateFields() {
        return ['status', 'headers', 'body'];
    },
};
