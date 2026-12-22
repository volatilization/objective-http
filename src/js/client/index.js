import adam from 'objective-gen';
import request from './request/request.js';
import bufferRequest from './request/buffer/bufferRequest.js';
import jsonBufferRequest from './request/buffer/type/jsonBufferRequest.js';
import response from './response/response.js';
import bufferResponse from './response/buffer/bufferResponse.js';
import jsonBufferResponse from './response/buffer/type/jsonBufferResponse.js';

// Composition point of the client tree. Adam — the primordial object — is
// spread into every exported object, so everything the library hands out
// descends from it.

export default {
    request: {
        request: { ...adam, ...request },
        buffer: {
            bufferRequest: { ...adam, ...request, ...bufferRequest },
            jsonBufferRequest: {
                ...adam,
                ...request,
                ...bufferRequest,
                ...jsonBufferRequest,
            },
        },
    },
    response: {
        response: { ...adam, ...response },
        buffer: {
            bufferResponse: { ...adam, ...response, ...bufferResponse },
            jsonBufferResponse: {
                ...adam,
                ...response,
                ...bufferResponse,
                ...jsonBufferResponse,
            },
        },
    },
};
