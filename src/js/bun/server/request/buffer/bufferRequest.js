export default {
    getBody() {
        return this.body;
    },

    async receive() {
        try {
            const text = await this.getStream().text();

            return {
                ...this,
                body: Buffer.from(text),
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
