module.exports = {
    getBody() {
        return this.body;
    },

    receive() {
        return new Promise((resolve, reject) => {
            try {
                this.getStream()
                    .arrayBuffer()
                    .then(
                        (arrayBuffer) => {
                            resolve({
                                ...this,
                                body: Buffer.from(arrayBuffer),
                            });
                        },
                        (e) => {
                            reject(
                                new Error('Server request error', {
                                    cause: { error: e, code: 'REQUEST_ERROR' },
                                }),
                            );
                        },
                    );
            } catch (e) {
                reject(
                    new Error('Server request error', {
                        cause: { error: e, code: 'REQUEST_ERROR' },
                    }),
                );
            }
        });
    },

    getOrigin(proxy = this) {
        return {
            ...this.origin?.getOrigin(proxy),
            ...(this.origin ?? this),
            body: proxy.body,
        };
    },
};
