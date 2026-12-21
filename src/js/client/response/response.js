export default {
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
        return this.getStream().body;
    },

    ok() {
        return 200 <= this.getStatus() && this.getStatus() < 300;
    },

    receive() {
        return {
            ...this,
            status: this.getStream().status,
            headers: this.getStream().headers,
        };
    },

    getStateFields() {
        return ['stream', 'status', 'headers'];
    },
};
