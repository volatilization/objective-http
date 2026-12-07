const { Readable } = require('node:stream');

module.exports = {
    getHeaders() {
        return {
            ...this.getOrigin({ ...this, body: this.getBody() }).getHeaders(),
            'content-length': this.getBuffer()
                ? Buffer.byteLength(this.getBuffer())
                : 0,
        };
    },

    getBody() {
        return this.getBuffer() ? Readable.from(this.getBuffer()) : null;
    },

    getBuffer() {
        return this.body;
    },
};
