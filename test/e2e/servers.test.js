import { describe, it, beforeAll, afterAll, expect } from 'bun:test';

import { server as serverTree } from '../../src/js/index.js';

const {
    server,
    servers,
    endpoint: { endpoint, endpoints },
    request: {
        request,
        buffer: { bufferRequest },
    },
    response: {
        response,
        buffer: { bufferResponse, plainBufferResponse, errorBufferResponse },
    },
} = serverTree;

const composedBufferRequest = { ...bufferRequest, origin: request };
const composedBufferResponse = { ...bufferResponse, origin: response };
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

        return 500;
    },
};

const chunkEndpoints = [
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

const composedEndpoints = {
    ...endpoints,
    origin: endpoint,
    request: composedBufferRequest,
    response: composedPlainBufferResponse,
    all: chunkEndpoints.map((implementation) => {
        return {
            ...endpoint,
            request: composedBufferRequest,
            response: composedPlainBufferResponse,
            implementation,
        };
    }),
};

const composedServers = {
    ...servers,
    origin: server,
    endpoint: composedEndpoints,
    errorResponse: composedErrorResponse,
    options: { port: 8084, threads: 3 },
};

describe('servers', async () => {
    let s;
    beforeAll(async () => {
        s = await composedServers.start();
    });
    afterAll(async () => {
        await s.stop();
    });

    await it('should start every instance', () => {
        expect(s.instance.length).toBe(3);
    });

    await it('should serve requests', async () => {
        const res = await fetch('http://localhost:8084/test');
        const body = await res.text();

        expect(res.status).toBe(200);
        expect(body).toBe('success');
    });

    await it('should serve requests repeatedly on the same port', async () => {
        for (let i = 0; i < 10; i++) {
            const res = await fetch('http://localhost:8084/test');
            const body = await res.text();

            expect(res.status).toBe(200);
            expect(body).toBe('success');
        }
    });

    await it('should stop every instance', async () => {
        const result = await s.stop();

        expect(result.instance).toBeUndefined();
        await expect(fetch('http://localhost:8084/test')).rejects.toThrow();
    });
});
