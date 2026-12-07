const { Readable } = require('node:stream');

module.exports = {
    getOptions() {
        const options = this.getOrigin().getOptions();

        return {
            ...options,
            headers: {
                ...options?.headers,
                'content-length': this.getBuffer()
                    ? Buffer.byteLength(this.getBuffer())
                    : 0,
            },
        };
    },

    getBody() {
        return this.getBuffer() ? Readable.from(this.getBuffer()) : null;
    },

    getBuffer() {
        return this.body;
    },
};
