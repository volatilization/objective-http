import adam from 'objective-gen';

import { describe, it, expect } from 'bun:test';

import clientRequest from '../../../../src/js/client/request/request.js';

async function catchRejection(promise) {
    return await promise.then(
        () => null,
        (error) => error,
    );
}

describe('client request', () => {
    it('getUrl returns the set url', () => {
        const req = { ...clientRequest, url: 'http://test' };

        expect(req.getUrl()).toBe('http://test');
    });

    it('getUrl builds from host, port and path', () => {
        const req = {
            ...clientRequest,
            options: { host: 'example.com', port: 8080, path: '/foo' },
        };

        expect(req.getUrl()).toBe('http://example.com:8080/foo');
    });

    it('getUrl honors the protocol option', () => {
        const req = {
            ...clientRequest,
            options: { protocol: 'https:', host: 'example.com' },
        };

        expect(req.getUrl()).toBe('https://example.com/');
    });

    it('getUrl falls back to localhost with root path', () => {
        const req = { ...clientRequest, options: {} };

        expect(req.getUrl()).toBe('http://localhost/');
    });

    it('getBody', () => {
        const req = { ...clientRequest, body: 'body' };

        expect(req.getBody()).toBe('body');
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

        expect(origin.response).toBe('response');
        expect(origin.url).toBe('url');
        expect(origin.options).toBe('options');
        expect(origin.body).toBe('body');
    });

    it('send fetches and receives', async () => {
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async (url, options) => {
            expect(url).toBe('http://test');
            expect(options.body).toBe('body');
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

            await expect(req.send()).resolves.toBe('received');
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

            const error = await catchRejection(req.send());

            expect(error.cause?.code).toBe('REQUEST_ERROR');
        } finally {
            globalThis.fetch = originalFetch;
        }
    });
});
