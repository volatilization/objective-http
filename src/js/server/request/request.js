module.exports = {
    getStream() {
        return this.stream;
    },

    getQuery() {
        return new URL(`http://localhost${this.getStream().url}`).searchParams;
    },

    getHeaders() {
        return new Headers(this.getStream().headers);
    },

    getRoute() {
        return {
            method: this.getStream().method,
            path: new URL(`http://localhost${this.getStream().url}`).pathname,
        };
    },

    getBody() {
        return this.getStream();
    },

    receive() {
        return this;
    },

    getOrigin(proxy = this) {
        return {
            ...this.origin?.getOrigin(proxy),
            ...(this.origin ?? this),
            stream: proxy.stream,
        };
    },
};
