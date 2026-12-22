export default {
    getHeaders() {
        return this.getOrigin({ ...this, body: this.getBuffer() }).getHeaders();
    },

    getBody() {
        return this.getBuffer();
    },

    getBuffer() {
        return this.body;
    },
};
