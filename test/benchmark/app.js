import { createEndpoints } from './endpoints.js';
import serverTree from '../../src/js/server/index.js';

function createApp({ port, waitFast, waitSlow, objects }) {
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
    } = serverTree;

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
    };

    return {
        ...server,
        endpoint: composedEndpoints,
        errorResponse: composedErrorResponse,
        options: { port, hostname: '127.0.0.1' },
    };
}

export { createApp };
