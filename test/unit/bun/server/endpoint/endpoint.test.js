/* node:coverage disable */

import adam from '../../../../../src/js/adam.js';

import { describe, it } from 'node:test';
import assert from 'node:assert';

import endpoint from '../../../../../src/js/bun/server/endpoint/endpoint.js';

describe('bun server endpoint', () => {
    it('getRequest and getResponse', () => {
        const ep = { ...endpoint, request: 'request', response: 'response' };

        assert.strictEqual(ep.getRequest(), 'request');
        assert.strictEqual(ep.getResponse(), 'response');
    });

    it('getOrigin', () => {
        const ep = {
            ...adam,
            ...endpoint,
            request: 'request',
            response: 'response',
            implementation: 'implementation',
        };

        const origin = ep.getOrigin();

        assert.strictEqual(origin.request, 'request');
        assert.strictEqual(origin.response, 'response');
        assert.strictEqual(origin.implementation, 'implementation');
    });

    it('getRoute prefers implementation.route', () => {
        const ep = {
            ...endpoint,
            implementation: {
                route: { method: 'GET', path: '/test' },
                getRoute: () => ({ method: 'POST', path: '/other' }),
            },
        };

        assert.deepEqual(ep.getRoute(), { method: 'GET', path: '/test' });
    });

    it('getRoute falls back to implementation.getRoute', () => {
        const ep = {
            ...endpoint,
            implementation: {
                getRoute: () => ({ method: 'POST', path: '/other' }),
            },
        };

        assert.deepEqual(ep.getRoute(), { method: 'POST', path: '/other' });
    });

    it('handle passes request data to implementation and sends', async () => {
        let received;
        const ep = {
            ...endpoint,
            getRequest: () => ({
                receive: async () => ({
                    getHeaders: () => 'headers',
                    getQuery: () => 'query',
                    pathParams: { id: '1' },
                    getBody: () => 'body',
                }),
            }),
            getResponse: () => ({
                send() {
                    return `sent:${this.status}:${this.body}`;
                },
            }),
            implementation: {
                route: { method: 'GET', path: '/x' },
                handle: async (args) => {
                    received = args;
                    return { status: 201, body: 'ok' };
                },
            },
        };

        assert.strictEqual(await ep.handle(), 'sent:201:ok');
        assert.deepEqual(received, {
            headers: 'headers',
            query: 'query',
            pathParams: { id: '1' },
            body: 'body',
        });
    });
});
