module.exports = {
    getStream() {
        return this.stream;
    },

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
        const stream = this.getStream();
        stream.writeHead(this.getStatus(), this.getHeaders());

        if (this.getBody()) {
            this.getBody().pipe(stream);
        } else {
            stream.end();
        }

        return this;
    },

    getOrigin(proxy = this) {
        return {
            ...this.origin?.getOrigin(proxy),
            ...(this.origin ?? this),
            stream: proxy.stream,
            status: proxy.status,
            headers: proxy.headers,
            body: proxy.body,
        };
    },
};
