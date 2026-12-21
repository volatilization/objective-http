/* node:coverage disable */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';

import { server as bunServerTree } from '../../src/js/bun/index.js';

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
    {
        route: {
            method: 'POST',
            path: '/not/a/json/test',
        },

        handle({ body }) {
            return {
                status: 200,
                body: body.toString(),
            };
        },
    },
];

const pathEndpoints = [
    {
        route: {
            method: 'GET',
            path: '/users/me',
        },

        handle() {
            return {
                status: 200,
                body: 'me',
            };
        },
    },
    {
        route: {
            method: 'GET',
            path: '/users/:id',
        },

        handle({ pathParams }) {
            return {
                status: 200,
                body: `user ${pathParams.id}`,
            };
        },
    },
];

const streamEndpoints = [
    {
        route: {
            method: 'POST',
            path: '/users/:id/posts/:postId',
        },

        async handle({ pathParams, body }) {
            let size = 0;

            for await (const chunk of body) {
                size += chunk.length;
            }

            return {
                status: 200,
                body: (async function* () {
                    yield `user ${pathParams.id} post ${pathParams.postId} size ${size}`;
                })(),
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
        )
        .concat(
            pathEndpoints.map((implementation) => {
                return {
                    ...endpoint,
                    request: composedBufferRequest,
                    response: composedPlainBufferResponse,
                    implementation,
                };
            }),
        )
        .concat(
            streamEndpoints.map((implementation) => {
                return {
                    ...endpoint,
                    request: request,
                    response: response,
                    implementation,
                };
            }),
        ),
}.init();

const composedServer = {
    ...server,
    endpoint: composedEndpoints,
    errorResponse: composedErrorResponse,
    options: { port: 8081 },
};

describe('bun server', { skip: typeof Bun === 'undefined' }, async () => {
    let s;
    before(async () => {
        s = await composedServer.start();
    });
    after(async () => {
        await s.stop();
    });

    await it('should be started', async () => {
        await assert.doesNotReject(() => fetch('http://localhost:8081'), {
            message: 'fetch failed',
        });
    });

    await it('should return 501', async () => {
        const res = await fetch('http://localhost:8081/not/a/test');

        assert.strictEqual(res.status, 501);
    });

    await it('should return 500', async () => {
        const res = await fetch('http://localhost:8081/error');

        assert.strictEqual(res.status, 500);
    });

    await it('should return 200 and query in body', async () => {
        const res = await fetch('http://localhost:8081/json/test?x=x0');
        const body = await res.text();

        assert.strictEqual(res.status, 200);
        assert.strictEqual(body, JSON.stringify({ x: 'x0' }));
    });

    await it('should return 400 cause not a json body', async () => {
        const res = await fetch('http://localhost:8081/not/a/json/test', {
            method: 'POST',
            body: 'not a real json',
        });

        assert.strictEqual(res.status, 400);
    });

    await it('should return 201 and test body', async () => {
        const testBody = { x: 'x0', y: 'y0' };
        const res = await fetch('http://localhost:8081/json/test', {
            method: 'POST',
            body: JSON.stringify(testBody),
        });
        const body = await res.text();

        assert.strictEqual(res.status, 201);
        assert.strictEqual(body, JSON.stringify(testBody));
    });

    await it('should match static route over dynamic', async () => {
        const res = await fetch('http://localhost:8081/users/me');
        const body = await res.text();

        assert.strictEqual(res.status, 200);
        assert.strictEqual(body, 'me');
    });

    await it('should match path parameter', async () => {
        const res = await fetch('http://localhost:8081/users/123');
        const body = await res.text();

        assert.strictEqual(res.status, 200);
        assert.strictEqual(body, 'user 123');
    });

    await it('should decode path parameter', async () => {
        const res = await fetch('http://localhost:8081/users/john%20doe');
        const body = await res.text();

        assert.strictEqual(res.status, 200);
        assert.strictEqual(body, 'user john doe');
    });

    await it('should match multiple path params and stream body', async () => {
        const res = await fetch('http://localhost:8081/users/123/posts/456', {
            method: 'POST',
            body: 'hello world',
        });
        const body = await res.text();

        assert.strictEqual(res.status, 200);
        assert.strictEqual(body, 'user 123 post 456 size 11');
    });
});
