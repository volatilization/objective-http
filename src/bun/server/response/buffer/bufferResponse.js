module.exports = {
    getHeaders() {
        return {
            ...this.getOrigin({ ...this, body: this.getBuffer() }).getHeaders(),
            'content-length': this.getBuffer()
                ? Buffer.byteLength(this.getBuffer())
                : 0,
        };
    },

    getBody() {
        return this.getBuffer();
    },

    getBuffer() {
        return this.body;
    },
};
