export default {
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

    getStateFields() {
        return ['error', 'errorMap'];
    },
};
