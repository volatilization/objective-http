import { describe, it, beforeAll, afterAll, expect } from 'bun:test';

import {
    server as serverTree,
    client as clientTree,
} from '../../src/js/index.js';

const {
    server,
    endpoint: { endpoint, endpoints },
    request: {
        request,
        buffer: { bufferRequest, jsonBufferRequest },
    },
    response: {
        response,
        buffer: {
            bufferResponse,
            jsonBufferResponse,
            plainBufferResponse,
            errorBufferResponse,
        },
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
const composedPlainBufferResponse = {
    ...plainBufferResponse,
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

const chunkEndpoints = [
    {
        route: {
            method: 'GET',
            path: '/error',
        },

        handle() {
            throw new Error('WTF');
        },
    },
];

const jsonEndpoints = [
    {
        route: {
            method: 'GET',
            path: '/json/test',
        },

        handle({ query }) {
            return {
                status: 200,
                body: query,
            };
        },
    },
    {
        route: {
            method: 'POST',
            path: '/json/test',
        },

        handle({ body }) {
            return {
                status: 201,
                body: body,
            };
        },
    },
];

const composedEndpoints = {
    ...endpoints,
    origin: endpoint,
    request: request,
    response: response,
    all: []
        .concat(
            chunkEndpoints.map((implementation) => {
                return {
                    ...endpoint,
                    request: composedBufferRequest,
                    response: composedPlainBufferResponse,
                    implementation,
                };
            }),
        )
        .concat(
            jsonEndpoints.map((implementation) => {
                return {
                    ...endpoint,
                    request: composedJsonBufferRequest,
                    response: composedJsonBufferResponse,
                    implementation,
                };
            }),
        ),
};

const composedServer = {
    ...server,
    endpoint: composedEndpoints,
    errorResponse: composedErrorResponse,
    options: { port: 8082 },
};

const {
    request: {
        request: clientRequest,
        buffer: {
            bufferRequest: clientBufferRequest,
            jsonBufferRequest: clientJsonBufferRequest,
        },
    },
    response: {
        response: clientResponse,
        buffer: {
            bufferResponse: clientBufferResponse,
            jsonBufferResponse: clientJsonBufferResponse,
        },
    },
} = clientTree;

const testedClientBufferResponse = {
    ...clientBufferResponse,
    origin: clientResponse,
};
const testedClientBufferRequest = {
    ...clientBufferRequest,
    origin: clientRequest,
    response: testedClientBufferResponse,
};
const testedClientJsonBufferResponse = {
    ...clientJsonBufferResponse,
    origin: testedClientBufferResponse,
};
const testedClientJsonBufferRequest = {
    ...clientJsonBufferRequest,
    origin: testedClientBufferRequest,
    response: testedClientJsonBufferResponse,
};

describe('client', async () => {
    let s;
    beforeAll(async () => {
        s = await composedServer.start();
    });
    afterAll(async () => {
        await s.stop();
    });

    await it('should reject on connection error', async () => {
        const error = await {
            ...testedClientBufferRequest,
            url: 'http://localhost:8083',
        }
            .send()
            .then(
                () => null,
                (e) => e,
            );

        expect(error?.cause?.code).toBe('REQUEST_ERROR');
    });

    await it('should return 500', async () => {
        const response = await {
            ...testedClientBufferRequest,
            url: 'http://localhost:8082/error',
        }.send();

        expect(response.getStatus()).toBe(500);
        expect(response.ok()).toBe(false);
    });

    await it('should return 501', async () => {
        const response = await {
            ...testedClientBufferRequest,
            url: 'http://localhost:8082/not_a_test',
        }.send();

        expect(response.getStatus()).toBe(501);
        expect(response.ok()).toBe(false);
    });

    await it('should return 200 and query as body', async () => {
        const response = await {
            ...testedClientJsonBufferRequest,
            url: 'http://localhost:8082/json/test?x=x0',
        }.send();

        expect(response.getStatus()).toBe(200);
        expect(response.ok()).toBe(true);
        expect(response.getBody()).toEqual({ x: 'x0' });
    });

    await it('should return 201 and sended body', async () => {
        const response = await {
            ...testedClientJsonBufferRequest,
            url: 'http://localhost:8082/json/test',
            options: {
                method: 'POST',
            },
            body: { y: 'y0' },
        }.send();

        expect(response.getStatus()).toBe(201);
        expect(response.ok()).toBe(true);
        expect(response.getBody()).toEqual({ y: 'y0' });
        expect(response.getHeaders()?.['content-type']).toBe(
            'application/json',
        );
        expect(response.getHeaders()?.['content-length']).toBe('10');
    });
});
