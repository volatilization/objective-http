/* node:coverage disable */

import { describe, it } from 'node:test';
import assert from 'node:assert';

import bufferResponse from '../../../../../../src/js/bun/server/response/buffer/bufferResponse.js';

describe('bun server buffer response', () => {
    it('getBuffer returns the body', () => {
        const res = { ...bufferResponse, body: Buffer.from('hi') };

        assert.strictEqual(res.getBuffer(), res.body);
    });

    it('getBody returns the buffer', () => {
        const res = { ...bufferResponse, body: Buffer.from('hi') };

        assert.strictEqual(res.getBody(), res.body);
    });

    it('getHeaders adds content-length', () => {
        const res = {
            ...bufferResponse,
            body: Buffer.from('hello'),
            getOrigin: () => ({
                getHeaders: () => ({ 'content-type': 'text/plain' }),
            }),
        };

        const headers = res.getHeaders();

        assert.strictEqual(headers['content-type'], 'text/plain');
        assert.strictEqual(headers['content-length'], 5);
    });
});
