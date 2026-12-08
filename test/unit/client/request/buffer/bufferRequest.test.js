/* node:coverage disable */

import { describe, it } from 'node:test';
import assert from 'node:assert';

import clientBufferRequest from '../../../../../src/js/client/request/buffer/bufferRequest.js';

describe('client buffer request', () => {
    it('getBuffer returns the body', () => {
        const req = { ...clientBufferRequest, body: Buffer.from('hi') };

        assert.strictEqual(req.getBuffer(), req.body);
    });

    it('getBody returns the buffer directly', () => {
        const req = { ...clientBufferRequest, body: Buffer.from('hi') };

        assert.strictEqual(req.getBody(), req.body);
    });

    it('getOptions adds content-length', () => {
        const req = {
            ...clientBufferRequest,
            body: Buffer.from('hello'),
            getOrigin: () => ({ getOptions: () => ({ method: 'POST' }) }),
        };

        const options = req.getOptions();

        assert.strictEqual(options.method, 'POST');
        assert.strictEqual(options.headers['content-length'], 5);
    });
});
