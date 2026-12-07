const response = require('./response');
const { bufferResponse, jsonBufferResponse } = require('./buffer');

module.exports = {
    response,
    buffer: {
        bufferResponse: { ...response, ...bufferResponse },
        jsonBufferResponse: { ...response, ...jsonBufferResponse },
    },
};
