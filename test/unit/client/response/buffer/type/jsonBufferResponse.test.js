/* node:coverage disable */

import { describe, it } from 'node:test';
import assert from 'node:assert';

import clientJsonBufferResponse from '../../../../../../src/js/client/response/buffer/type/jsonBufferResponse.js';

describe('client json buffer response', () => {
    it('getBody returns empty body', () => {
        const res = {
            ...clientJsonBufferResponse,
            getOrigin: () => ({ getBody: () => Buffer.alloc(0) }),
        };

        assert.strictEqual(res.getBody().length, 0);
    });

    it('getBody throws on invalid json', () => {
        const res = {
            ...clientJsonBufferResponse,
            getOrigin: () => ({ getBody: () => Buffer.from('not json') }),
        };

        assert.throws(
            () => res.getBody(),
            (e) => e.cause?.code === 'RESPONSE_ERROR',
        );
    });

    it('getBody rethrows non-syntax error', () => {
        const res = {
            ...clientJsonBufferResponse,
            getOrigin: () => ({ getBody: () => null }),
        };

        assert.throws(() => res.getBody(), TypeError);
    });
});
