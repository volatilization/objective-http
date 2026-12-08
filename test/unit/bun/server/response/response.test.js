/* node:coverage disable */

import adam from '../../../../../src/js/adam.js';

import { describe, it } from 'node:test';
import assert from 'node:assert';

import response from '../../../../../src/js/bun/server/response/response.js';

describe('bun server response', () => {
    it('getOrigin', () => {
        const res = {
            ...adam,
            ...response,
            status: 'status',
            headers: 'headers',
            body: 'body',
        };

        const origin = res.getOrigin();

        assert.strictEqual(origin.status, 'status');
        assert.strictEqual(origin.headers, 'headers');
        assert.strictEqual(origin.body, 'body');
    });

    it('send returns a Response', async () => {
        const res = {
            ...response,
            status: 201,
            headers: { 'content-type': 'text/plain' },
            body: 'hi',
        };

        const result = res.send();

        assert.ok(result instanceof Response);
        assert.strictEqual(result.status, 201);
        assert.strictEqual(result.headers.get('content-type'), 'text/plain');
        assert.strictEqual(await result.text(), 'hi');
    });
});
