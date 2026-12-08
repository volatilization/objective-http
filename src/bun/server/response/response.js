module.exports = {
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

    getOrigin(proxy = this) {
        return {
            ...this.origin?.getOrigin(proxy),
            ...(this.origin ?? this),
            status: proxy.status,
            headers: proxy.headers,
            body: proxy.body,
        };
    },
};
