module.exports = {
    getOptions() {
        const options = this.getOrigin({
            ...this,
            body: this.getBuffer(),
        }).getOptions();

        return {
            ...options,
            headers: {
                ...options?.headers,
                'content-type': 'application/json',
            },
        };
    },

    getBuffer() {
        return JSON.stringify(this.body);
    },
};
