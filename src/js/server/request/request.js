export default {
    getStream() {
        return this.stream;
    },

    getUrl() {
        if (this.url) {
            return this.url;
        }

        this.url = new URL(`http://localhost${this.getStream().url}`);

        return this.url;
    },

    getQuery() {
        return this.getUrl().searchParams;
    },

    getHeaders() {
        return new Headers(this.getStream().headers);
    },

    getRoute() {
        return {
            method: this.getStream().method,
            path: this.getUrl().pathname,
        };
    },

    getBody() {
        return this.getStream();
    },

    receive() {
        return this;
    },

    getStateFields() {
        return ['stream'];
    },
};
