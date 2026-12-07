module.exports = {
    getError() {
        return this.error;
    },

    getErrorMap() {
        return this.errorMap;
    },

    getStatus() {
        return this.getErrorMap()?.(this.getError()) ?? 500;
    },

    getBuffer() {
        return this.getError().message;
    },

    getOrigin(proxy = this) {
        return {
            ...this.origin?.getOrigin(proxy),
            ...(this.origin ?? this),
            error: proxy.error,
            errorMap: proxy.errorMap,
        };
    },
};
