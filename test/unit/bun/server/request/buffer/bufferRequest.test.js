/* node:coverage disable */

import adam from '../../../../../../src/js/adam.js';

import { describe, it } from 'node:test';
import assert from 'node:assert';

import bufferRequest from '../../../../../../src/js/bun/server/request/buffer/bufferRequest.js';

describe('bun server buffer request', () => {
    it('getBody returns the buffered body', () => {
        const req = { ...bufferRequest, body: Buffer.from('hi') };

        assert.strictEqual(req.getBody(), req.body);
    });

    it('getOrigin returns the body', () => {
        const req = { ...adam, ...bufferRequest, body: Buffer.from('hi') };

        assert.strictEqual(req.getOrigin().body, req.body);
    });

    it('receive resolves body from stream text', async () => {
        const req = {
            ...bufferRequest,
            getStream: () => ({ text: async () => 'hello' }),
        };

        const result = await req.receive();

        assert.strictEqual(result.body.toString(), 'hello');
    });

    it('receive rejects when text rejects', async () => {
        const req = {
            ...bufferRequest,
            getStream: () => ({
                text: async () => {
                    throw new Error('boom');
                },
            }),
        };

        await assert.rejects(
            req.receive(),
            (e) => e.cause?.code === 'REQUEST_ERROR',
        );
    });

    it('receive rejects when getStream throws', async () => {
        const req = {
            ...bufferRequest,
            getStream: () => {
                throw new Error('boom');
            },
        };

        await assert.rejects(
            req.receive(),
            (e) => e.cause?.code === 'REQUEST_ERROR',
        );
    });
});
