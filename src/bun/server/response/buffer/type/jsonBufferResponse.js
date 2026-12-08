module.exports = {
    getHeaders() {
        return {
            ...this.getOrigin({
                ...this,
                body: this.getBuffer(),
            }).getHeaders(),
            'content-type': 'application/json',
        };
    },

    getBuffer() {
        return JSON.stringify(this.body);
    },
};
