export default {
    getStream() {
        return this.stream;
    },

    getStatus() {
        return this.status;
    },

    getHeaders() {
        return this.headers;
    },

    getBody() {
        return this.body;
    },

    send() {
        const stream = this.getStream();
        stream.writeHead(this.getStatus(), this.getHeaders());

        if (this.getBody()) {
            this.getBody().pipe(stream);
        } else {
            stream.end();
        }

        return this;
    },

    getStateFields() {
        return ['stream', 'status', 'headers', 'body'];
    },
};
