module.exports = {
    getHeaders() {
        return {
            ...this.getOrigin({
                ...this,
                body: this.getBuffer(),
            }).getHeaders(),
            'content-type': 'text/plain; charset=utf-8',
        };
    },
};
