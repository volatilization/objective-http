export default {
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

    getStateFields() {
        return ['stream'];
    },
};
