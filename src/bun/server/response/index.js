const response = require('./response');
const {
    bufferResponse,
    jsonBufferResponse,
    plainBufferResponse,
    errorBufferResponse,
} = require('./buffer');

module.exports = {
    response,
    buffer: {
        bufferResponse: { ...response, ...bufferResponse },
        jsonBufferResponse: { ...response, ...jsonBufferResponse },
        plainBufferResponse: { ...response, ...plainBufferResponse },
        errorBufferResponse: { ...response, ...errorBufferResponse },
    },
};
