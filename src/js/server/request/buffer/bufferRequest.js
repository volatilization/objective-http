export default {
    getBody() {
        return this.body;
    },

    async receive() {
        try {
            const chunks = [];

            for await (const chunk of this.getStream()) {
                chunks.push(chunk);
            }

            return {
                ...this,
                body: Buffer.concat(chunks),
            };
        } catch (e) {
            throw new Error('Server request error', {
                cause: { error: e, code: 'REQUEST_ERROR' },
            });
        }
    },

    getStateFields() {
        return ['body'];
    },
};
