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
        return this.getStream();
    },

    ok() {
        return 200 <= this.getStatus() && this.getStatus() < 300;
    },

    receive() {
        return Promise.resolve({
            ...this,
            status: this.getStream().statusCode,
            headers: new Headers(this.getStream().headers),
        });
    },

    getOrigin(proxy = this) {
        return {
            ...this.origin?.getOrigin(proxy),
            ...(this.origin ?? this),
            stream: proxy.stream,
            status: proxy.status,
            headers: proxy.headers,
        };
    },
};
