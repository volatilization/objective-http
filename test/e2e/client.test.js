/* node:coverage disable */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import http from 'node:http';

import serverTree from '../../src/js/server/index.js';
import clientTree from '../../src/js/client/index.js';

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

const testedServerBufferRequest = { ...bufferRequest, origin: request };
const testedServerJsonBufferRequest = {
    ...jsonBufferRequest,
    origin: testedServerBufferRequest,
};
const testedServerBufferResponse = { ...bufferResponse, origin: response };
const testedServerJsonBufferResponse = {
    ...jsonBufferResponse,
    origin: testedServerBufferResponse,
};
const testedServerPlainBufferResponse = {
    ...plainBufferResponse,
    origin: testedServerBufferResponse,
};
const testedServerErrorResponse = {
    ...errorBufferResponse,
    origin: testedServerBufferResponse,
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
    {
        route: {
            method: 'GET',
            path: '/test',
        },

        handle() {
            return {
                status: 200,
                body: 'success',
            };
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
const testedEndpoints = {
    ...endpoints,
    origin: endpoint,
    request: request,
    response: response,
    all: []
        .concat(
            chunkEndpoints.map((en) => {
                return {
                    ...endpoint,
                    request: testedServerBufferRequest,
                    response: testedServerPlainBufferResponse,
                    implementation: en,
                };
            }),
        )
        .concat(
            jsonEndpoints.map((en) => {
                return {
                    ...endpoint,
                    request: testedServerJsonBufferRequest,
                    response: testedServerJsonBufferResponse,
                    implementation: en,
                };
            }),
        ),
}.init();

const testedServer = {
    ...server,
    endpoint: testedEndpoints,
    errorResponse: testedServerErrorResponse,
    options: { port: 8090 },
    http,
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
    before(async () => {
        s = await testedServer.start();
    });
    after(async () => {
        await s.stop();
    });

    await it('should be started', async () => {
        try {
            await {
                ...testedClientBufferRequest,
                url: 'http://localhost:8091',
            }.send();
        } catch (e) {
            assert.strictEqual(e.cause.code, 'REQUEST_ERROR');
        }
    });

    await it('should return 500', async () => {
        const response = await {
            ...testedClientBufferRequest,
            url: 'http://localhost:8090/error',
        }.send();

        assert.strictEqual(response.getStatus(), 500);
    });

    await it('should return 501', async () => {
        const response = await {
            ...testedClientBufferRequest,
            url: 'http://localhost:8090/not_a_test',
        }.send();

        assert.strictEqual(response.getStatus(), 501);
        assert.equal(response.ok(), false);
    });

    await it('should return 200 and query as body', async () => {
        const response = await {
            ...testedClientJsonBufferRequest,
            url: 'http://localhost:8090/json/test?x=x0',
        }.send();

        assert.strictEqual(response.getStatus(), 200);
        assert.equal(response.ok(), true);
        assert.deepEqual(response.getBody(), { x: 'x0' });
    });

    await it('should return 201 and sended body', async () => {
        const response = await {
            ...testedClientJsonBufferRequest,
            url: 'http://localhost:8090/json/test',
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
