/* node:coverage disable */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';

import {
    server as bunServerTree,
    client as bunClientTree,
} from '../../src/js/bun/index.js';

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
} = bunServerTree;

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
}.init();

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
} = bunClientTree;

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

describe('bun client', { skip: typeof Bun === 'undefined' }, async () => {
    let s;
    before(async () => {
        s = await composedServer.start();
    });
    after(async () => {
        await s.stop();
    });

    await it('should reject on connection error', async () => {
        await assert.rejects(
            () =>
                ({
                    ...testedClientBufferRequest,
                    url: 'http://localhost:8083',
                }).send(),
            (e) => e.cause?.code === 'REQUEST_ERROR',
        );
    });

    await it('should return 500', async () => {
        const response = await {
            ...testedClientBufferRequest,
            url: 'http://localhost:8082/error',
        }.send();

        assert.strictEqual(response.getStatus(), 500);
    });

    await it('should return 501', async () => {
        const response = await {
            ...testedClientBufferRequest,
            url: 'http://localhost:8082/not_a_test',
        }.send();

        assert.strictEqual(response.getStatus(), 501);
        assert.equal(response.ok(), false);
    });

    await it('should return 200 and query as body', async () => {
        const response = await {
            ...testedClientJsonBufferRequest,
            url: 'http://localhost:8082/json/test?x=x0',
        }.send();

        assert.strictEqual(response.getStatus(), 200);
        assert.equal(response.ok(), true);
        assert.deepEqual(response.getBody(), { x: 'x0' });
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

        assert.strictEqual(response.getStatus(), 201);
        assert.equal(response.ok(), true);
        assert.deepEqual(response.getBody(), { y: 'y0' });
        assert.strictEqual(
            response.getHeaders()?.['content-type'],
            'application/json',
        );
        assert.strictEqual(response.getHeaders()?.['content-length'], '10');
    });
});
