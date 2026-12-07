const bufferRequest = require('./bufferRequest');
const { jsonBufferRequest } = require('./type');

module.exports = {
    bufferRequest,
    jsonBufferRequest: {
        ...bufferRequest,
        ...jsonBufferRequest,
    },
};
