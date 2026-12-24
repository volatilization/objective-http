import adam from 'objective-gen';
import server from './server.js';
import servers from './servers.js';
import endpoint from './endpoint/endpoint.js';
import endpoints from './endpoint/endpoints.js';
import traceEndpoint from './endpoint/trace/traceEndpoint.js';
import request from './request/request.js';
import bufferRequest from './request/buffer/bufferRequest.js';
import jsonBufferRequest from './request/buffer/type/jsonBufferRequest.js';
import response from './response/response.js';
import bufferResponse from './response/buffer/bufferResponse.js';
import jsonBufferResponse from './response/buffer/type/jsonBufferResponse.js';
import plainBufferResponse from './response/buffer/type/plainBufferResponse.js';
import errorBufferResponse from './response/buffer/error/errorBufferResponse.js';

// Composition point of the server tree. Adam — the primordial object — is
// spread into every exported object, so everything the library hands out
// descends from it.

export default {
    server: { ...adam, ...server },
    servers: { ...adam, ...server, ...servers },
    endpoint: {
        endpoint: { ...adam, ...endpoint },
        endpoints: { ...adam, ...endpoint, ...endpoints },
        trace: {
            traceEndpoint: { ...adam, ...endpoint, ...traceEndpoint },
        },
    },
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
            plainBufferResponse: {
                ...adam,
                ...response,
                ...bufferResponse,
                ...plainBufferResponse,
            },
            errorBufferResponse: {
                ...adam,
                ...response,
                ...bufferResponse,
                ...plainBufferResponse,
                ...errorBufferResponse,
            },
        },
    },
};
