module.exports = {
    getStream() {
        return this.stream;
    },

    getQuery() {
        return new URL(this.getStream().url).searchParams;
    },

    getHeaders() {
        return this.getStream().headers;
    },

    getBody() {
        return this.getStream().body;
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
