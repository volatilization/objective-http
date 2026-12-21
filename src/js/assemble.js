import adam from './adam.js';
import jsonBufferRequest from './server/request/buffer/type/jsonBufferRequest.js';
import jsonBufferResponse from './server/response/buffer/type/jsonBufferResponse.js';
import plainBufferResponse from './server/response/buffer/type/plainBufferResponse.js';
import errorBufferResponse from './server/response/buffer/error/errorBufferResponse.js';
import clientJsonBufferRequest from './client/request/buffer/type/jsonBufferRequest.js';
import clientJsonBufferResponse from './client/response/buffer/type/jsonBufferResponse.js';

// Shared composition. Adam — the primordial object — is inlined into every
// exported object, so everything the library hands out descends from it.
// - `server` builds the `{ server, endpoint, request, response }` tree from a
//   runtime-specific transport layer: node:http (`src/js/server`) or
//   Bun.serve (`src/js/bun`).
// - `client` builds the `{ request, response }` tree from the fetch-based
//   transport modules (`src/js/client`).
export const server = (transport) => {
    const {
        server,
        endpoint,
        endpoints,
        request,
        bufferRequest,
        response,
        bufferResponse,
    } = transport;

    const jsonRequest = { ...bufferRequest, ...jsonBufferRequest };
    const jsonResponse = { ...bufferResponse, ...jsonBufferResponse };
    const plainResponse = { ...bufferResponse, ...plainBufferResponse };
    const errorResponse = {
        ...bufferResponse,
        ...plainBufferResponse,
        ...errorBufferResponse,
    };

    return {
        server: { ...adam, ...server },
        endpoint: {
            endpoint: { ...adam, ...endpoint },
            endpoints: { ...adam, ...endpoint, ...endpoints },
        },
        request: {
            request: { ...adam, ...request },
            buffer: {
                bufferRequest: { ...adam, ...request, ...bufferRequest },
                jsonBufferRequest: { ...adam, ...request, ...jsonRequest },
            },
        },
        response: {
            response: { ...adam, ...response },
            buffer: {
                bufferResponse: { ...adam, ...response, ...bufferResponse },
                jsonBufferResponse: { ...adam, ...response, ...jsonResponse },
                plainBufferResponse: {
                    ...adam,
                    ...response,
                    ...plainResponse,
                },
                errorBufferResponse: {
                    ...adam,
                    ...response,
                    ...errorResponse,
                },
            },
        },
    };
};

export const client = (transport) => {
    const { request, bufferRequest, response, bufferResponse } = transport;

    return {
        request: {
            request: { ...adam, ...request },
            buffer: {
                bufferRequest: { ...adam, ...request, ...bufferRequest },
                jsonBufferRequest: {
                    ...adam,
                    ...request,
                    ...bufferRequest,
                    ...clientJsonBufferRequest,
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
                    ...clientJsonBufferResponse,
                },
            },
        },
    };
};
