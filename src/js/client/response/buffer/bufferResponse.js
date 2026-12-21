export default {
    getBody() {
        return this.body;
    },

    async receive() {
        try {
            const arrayBuffer = await this.getStream().arrayBuffer();

            return {
                ...this,
                status: this.getStream().status,
                headers: this.getStream().headers,
                body: Buffer.from(arrayBuffer),
            };
        } catch (e) {
            throw new Error('Client response error', {
                cause: { error: e, code: 'RESPONSE_ERROR' },
            });
        }
    },

    getStateFields() {
        return ['body'];
    },
};
