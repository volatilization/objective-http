const bufferResponse = require('./bufferResponse');
const { jsonBufferResponse } = require('./type');

module.exports = {
    bufferResponse,
    jsonBufferResponse: { ...bufferResponse, ...jsonBufferResponse },
};
