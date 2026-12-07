module.exports = {
    getBody() {
        return this.body;
    },

    receive() {
        return new Promise((resolve, reject) => {
            try {
                this.getStream().on('error', (e) => {
                    reject(
                        new Error('Server request error', {
                            cause: { error: e, code: 'REQUEST_ERROR' },
                        }),
                    );
                });

                let chunks = [];
                this.getStream().on('data', (chunk) => chunks.push(chunk));
                this.getStream().on('end', () => {
                    resolve({
                        ...this,
                        body: Buffer.concat(chunks),
                    });
                });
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
