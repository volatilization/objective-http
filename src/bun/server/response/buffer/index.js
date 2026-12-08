const bufferResponse = require('./bufferResponse');
const { plainBufferResponse, jsonBufferResponse } = require('./type');
const { errorBufferResponse } = require('./error');

module.exports = {
    bufferResponse,
    jsonBufferResponse: { ...bufferResponse, ...jsonBufferResponse },
    plainBufferResponse: { ...bufferResponse, ...plainBufferResponse },
    errorBufferResponse: {
        ...bufferResponse,
        ...plainBufferResponse,
        ...errorBufferResponse,
    },
};
