/* node:coverage disable */

import adam from '../../../../src/js/adam.js';

import { describe, it } from 'node:test';
import assert from 'node:assert';

import clientRequest from '../../../../src/js/client/request/request.js';

describe('client request', () => {
    it('getUrl returns the set url', () => {
        const req = { ...clientRequest, url: 'http://test' };

        assert.strictEqual(req.getUrl(), 'http://test');
    });

    it('getUrl builds from host, port and path', () => {
        const req = {
            ...clientRequest,
            options: { host: 'example.com', port: 8080, path: '/foo' },
        };

        assert.strictEqual(req.getUrl(), 'http://example.com:8080/foo');
    });

    it('getUrl falls back to localhost with root path', () => {
        const req = { ...clientRequest, options: {} };

        assert.strictEqual(req.getUrl(), 'http://localhost/');
    });

    it('getBody', () => {
        const req = { ...clientRequest, body: 'body' };

        assert.strictEqual(req.getBody(), 'body');
    });

    it('getOrigin', () => {
        const req = {
            ...adam,
            ...clientRequest,
            response: 'response',
            url: 'url',
            options: 'options',
            body: 'body',
        };

        const origin = req.getOrigin();

        assert.strictEqual(origin.response, 'response');
        assert.strictEqual(origin.url, 'url');
        assert.strictEqual(origin.options, 'options');
        assert.strictEqual(origin.body, 'body');
    });

    it('send fetches and receives', async () => {
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async (url, options) => {
            assert.strictEqual(url, 'http://test');
            assert.strictEqual(options.body, 'body');
            return { status: 200 };
        };

        try {
            const req = {
                ...clientRequest,
                url: 'http://test',
                options: {},
                body: 'body',
                response: {
                    receive: async () => 'received',
                },
            };

            assert.strictEqual(await req.send(), 'received');
        } finally {
            globalThis.fetch = originalFetch;
        }
    });

    it('send wraps fetch rejection', async () => {
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async () => {
            throw new Error('boom');
        };

        try {
            const req = {
                ...clientRequest,
                url: 'http://test',
                options: {},
                response: {},
            };

            await assert.rejects(
                req.send(),
                (e) => e.cause?.code === 'REQUEST_ERROR',
            );
        } finally {
            globalThis.fetch = originalFetch;
        }
    });
});
