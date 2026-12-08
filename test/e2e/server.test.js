/* node:coverage disable */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { Readable } from 'node:stream';
import http from 'node:http';

import serverTree from '../../src/js/server/index.js';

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

const testedBufferRequest = { ...bufferRequest, origin: request };
const testedJsonBufferRequest = {
    ...jsonBufferRequest,
    origin: testedBufferRequest,
};
const testedBufferResponse = { ...bufferResponse, origin: response };
const testedJsonBufferResponse = {
    ...jsonBufferResponse,
    origin: testedBufferResponse,
};
const testedPlainBufferResponse = {
    ...plainBufferResponse,
    origin: testedBufferResponse,
};
const testedErrorResponse = {
    ...errorBufferResponse,
    origin: testedBufferResponse,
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
        getRoute() {
            return {
                method: 'GET',
                path: '/test',
            };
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
                body: Readable.from([
                    `user ${pathParams.id} post ${pathParams.postId} size ${size}`,
                ]),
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
                    request: testedBufferRequest,
                    response: testedPlainBufferResponse,
                    implementation: en,
                };
            }),
        )
        .concat(
            jsonEndpoints.map((en) => {
                return {
                    ...endpoint,
                    request: testedJsonBufferRequest,
                    response: testedJsonBufferResponse,
                    implementation: en,
                };
            }),
        )
        .concat(
            pathEndpoints.map((en) => {
                return {
                    ...endpoint,
                    request: testedBufferRequest,
                    response: testedPlainBufferResponse,
                    implementation: en,
                };
            }),
        )
        .concat(
            streamEndpoints.map((en) => {
                return {
                    ...endpoint,
                    request: request,
                    response: response,
                    implementation: en,
                };
            }),
        ),
}.init();

const testedServer = {
    ...server,
    endpoint: testedEndpoints,
    errorResponse: testedErrorResponse,
    options: { port: 8080 },
    http,
};

describe('server', async () => {
    let s;
    before(async () => {
        s = await testedServer.start();
    });
    after(async () => {
        await s.stop();
    });

    await it('should be started', async () => {
        await assert.doesNotReject(() => fetch('http://localhost:8080'), {
            message: 'fetch failed',
        });
    });

    await it('should return 501', async () => {
        const response = await fetch('http://localhost:8080/not/a/test');

        assert.strictEqual(response.status, 501);
        console.log(response.headers);
    });

    await it('should return 500', async () => {
        const response = await fetch('http://localhost:8080/error');

        assert.strictEqual(response.status, 500);
        console.log(response.headers);
    });

    await it('should return 200 and query in body', async () => {
        const response = await fetch('http://localhost:8080/json/test?x=x0');
        const body = await (await response.blob()).text();

        assert.strictEqual(response.status, 200);
        assert.strictEqual(body, JSON.stringify({ x: 'x0' }));
    });

    await it('should return 400 cause not a json body', async () => {
        const response = await fetch(
            'http://localhost:8080/not/a/json/test?x=x0',
            {
                method: 'POST',
                body: 'not a real json',
            },
        );

        assert.strictEqual(response.status, 400);
        console.log(response.headers);
    });

    await it('should return 201 and test body', async () => {
        const testBody = { x: 'x0', y: 'y0' };
        const response = await fetch('http://localhost:8080/json/test?z=z', {
            method: 'POST',
            body: JSON.stringify(testBody),
        });
        const body = await (await response.blob()).text();

        assert.strictEqual(response.status, 201);
        assert.strictEqual(body, JSON.stringify(testBody));
    });

    await it('should match static route over dynamic', async () => {
        const response = await fetch('http://localhost:8080/users/me');
        const body = await (await response.blob()).text();

        assert.strictEqual(response.status, 200);
        assert.strictEqual(body, 'me');
    });

    await it('should match path parameter', async () => {
        const response = await fetch('http://localhost:8080/users/123');
        const body = await (await response.blob()).text();

        assert.strictEqual(response.status, 200);
        assert.strictEqual(body, 'user 123');
    });

    await it('should decode path parameter', async () => {
        const response = await fetch('http://localhost:8080/users/john%20doe');
        const body = await (await response.blob()).text();

        assert.strictEqual(response.status, 200);
        assert.strictEqual(body, 'user john doe');
    });

    await it('should match multiple path params and stream body', async () => {
        const response = await fetch(
            'http://localhost:8080/users/123/posts/456',
            {
                method: 'POST',
                body: 'hello world',
            },
        );
        const body = await (await response.blob()).text();

        assert.strictEqual(response.status, 200);
        assert.strictEqual(body, 'user 123 post 456 size 11');
    });
});
