const request = require('./request');
const { bufferRequest, jsonBufferRequest } = require('./buffer');

module.exports = {
    request,
    buffer: {
        bufferRequest: { ...request, ...bufferRequest },
        jsonBufferRequest: { ...request, ...jsonBufferRequest },
    },
};
