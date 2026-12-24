export default {
    getStream() {
        return this.stream;
    },

    getUrl() {
        if (!this.url) {
            this.url = new URL(this.getStream().url);
        }

        return this.url;
    },

    getQuery() {
        return this.getUrl().searchParams;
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
};
