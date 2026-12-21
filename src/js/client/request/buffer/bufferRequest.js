export default {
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
        return this.getBuffer();
    },

    getBuffer() {
        return this.body;
    },
};
