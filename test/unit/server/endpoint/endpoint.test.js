import adam from 'objective-gen';

import { describe, it, expect } from 'bun:test';

import endpoint from '../../../../src/js/server/endpoint/endpoint.js';

describe('server endpoint', () => {
    it('getRequest and getResponse', () => {
        const ep = { ...endpoint, request: 'request', response: 'response' };

        expect(ep.getRequest()).toBe('request');
        expect(ep.getResponse()).toBe('response');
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

        expect(origin.request).toBe('request');
        expect(origin.response).toBe('response');
        expect(origin.implementation).toBe('implementation');
    });

    it('getRoute prefers implementation.route', () => {
        const ep = {
            ...endpoint,
            implementation: {
                route: { method: 'GET', path: '/test' },
                getRoute: () => ({ method: 'POST', path: '/other' }),
            },
        };

        expect(ep.getRoute()).toEqual({ method: 'GET', path: '/test' });
    });

    it('getRoute falls back to implementation.getRoute', () => {
        const ep = {
            ...endpoint,
            implementation: {
                getRoute: () => ({ method: 'POST', path: '/other' }),
            },
        };

        expect(ep.getRoute()).toEqual({ method: 'POST', path: '/other' });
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

        await expect(ep.handle()).resolves.toBe('sent:201:ok');
        expect(received).toEqual({
            headers: 'headers',
            query: 'query',
            pathParams: { id: '1' },
            body: 'body',
        });
    });
});
