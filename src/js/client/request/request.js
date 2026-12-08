export default {
    getResponse() {
        return this.response;
    },

    getUrl() {
        if (this.url) {
            return this.url;
        }

        const options = this.getOptions() ?? {};
        const host = options.host ?? 'localhost';
        const port = options.port;
        const path = options.path ?? '/';
        const protocol = options.protocol ?? 'http:';

        return `${protocol}//${host}${port ? `:${port}` : ''}${path}`;
    },

    getOptions() {
        return this.options;
    },

    getBody() {
        return this.body;
    },

    send() {
        return fetch(this.getUrl(), {
            ...this.getOptions(),
            body: this.getBody(),
        }).then(
            (stream) => ({ ...this.getResponse(), stream }).receive(),
            (e) => {
                throw new Error('Client request error', {
                    cause: { error: e, code: 'REQUEST_ERROR' },
                });
            },
        );
    },

    getStateFields() {
        return ['response', 'url', 'options', 'body'];
    },
};
