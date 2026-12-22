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
        const body = this.getBody();
        const headers = { ...this.getHeaders() };

        if (typeof body === 'string' || Buffer.isBuffer(body)) {
            headers['content-length'] = Buffer.byteLength(body);
        }

        return new Response(body, {
            status: this.getStatus(),
            headers,
        });
    },
};
