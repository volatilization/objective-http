import http from 'node:http';

import { createEndpoints } from './endpoints.js';
import serverTree from '../../src/js/server/index.js';
import { server as bunServerTree } from '../../src/js/bun/index.js';

function loadServerTree(target) {
    if (target === 'node') {
        return serverTree;
    }

    if (target === 'bun') {
        return bunServerTree;
    }

    throw new Error(`Unsupported target: ${target}`);
}

function createApp({ target, port, waitFast, waitSlow, objects }) {
    const {
        server,
        endpoint: { endpoint, endpoints },
        request: {
            request,
            buffer: { bufferRequest, jsonBufferRequest },
        },
        response: {
            response,
            buffer: { bufferResponse, jsonBufferResponse, errorBufferResponse },
        },
    } = loadServerTree(target);

    const composedBufferRequest = { ...bufferRequest, origin: request };
    const composedJsonBufferRequest = {
        ...jsonBufferRequest,
        origin: composedBufferRequest,
    };
    const composedBufferResponse = { ...bufferResponse, origin: response };
    const composedJsonBufferResponse = {
        ...jsonBufferResponse,
        origin: composedBufferResponse,
    };
    const composedErrorResponse = {
        ...errorBufferResponse,
        origin: composedBufferResponse,
        errorMap: (error) => {
            if (error.cause?.code === 'ENDPOINT_NOT_IMPLEMENTED') {
                return 501;
            }

            if (error.cause?.code === 'INVALID_REQUEST') {
                return 400;
            }

            return 500;
        },
    };

    const implementations = createEndpoints({ waitFast, waitSlow, objects });
    const composedEndpoints = {
        ...endpoints,
        origin: endpoint,
        request,
        response,
        all: implementations.map((implementation) => ({
            ...endpoint,
            request: composedJsonBufferRequest,
            response: composedJsonBufferResponse,
            implementation,
        })),
    }.init();

    const app = {
        ...server,
        endpoint: composedEndpoints,
        errorResponse: composedErrorResponse,
        options:
            target === 'bun'
                ? { port, hostname: '127.0.0.1' }
                : { port, host: '127.0.0.1' },
    };

    if (target === 'node') {
        app.http = http;
    }

    return app;
}

export { createApp };
