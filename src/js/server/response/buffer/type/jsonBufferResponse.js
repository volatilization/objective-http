export default {
    getHeaders() {
        return {
            ...this.getOrigin({ ...this, body: this.body }).getHeaders(),
            'content-type': 'application/json',
        };
    },

    getBody() {
        return this.body;
    },

    send() {
        return Response.json(this.getBody(), {
            status: this.getStatus(),
            headers: this.getHeaders(),
        });
    },
};
