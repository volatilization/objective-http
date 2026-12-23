import { describe, it, expect } from 'bun:test';

import serverTree from '../../../../src/js/server/index.js';

const { response } = serverTree.response;

describe('server response', () => {
    it('getOrigin', () => {
        const res = {
            ...response,
            status: 'status',
            headers: 'headers',
            body: 'body',
        };

        const origin = res.getOrigin();

        expect(origin.status).toBe('status');
        expect(origin.headers).toBe('headers');
        expect(origin.body).toBe('body');
    });

    it('send returns a Response', async () => {
        const res = {
            ...response,
            status: 201,
            headers: { 'content-type': 'text/plain' },
            body: 'hi',
        };

        const result = res.send();

        expect(result).toBeInstanceOf(Response);
        expect(result.status).toBe(201);
        expect(result.headers.get('content-type')).toBe('text/plain');
        expect(result.headers.get('content-length')).toBe('2');
        await expect(result.text()).resolves.toBe('hi');
    });
});
