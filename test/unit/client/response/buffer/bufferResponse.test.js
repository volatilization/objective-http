/* node:coverage disable */

import { describe, it } from 'node:test';
import assert from 'node:assert';

import clientBufferResponse from '../../../../../src/js/client/response/buffer/bufferResponse.js';

describe('client buffer response', () => {
    it('getBody returns the buffered body', () => {
        const res = { ...clientBufferResponse, body: Buffer.from('hi') };

        assert.strictEqual(res.getBody(), res.body);
    });

    it('receive resolves the buffered body', async () => {
        const headers = new Headers({ 'content-type': 'text/plain' });
        const res = {
            ...clientBufferResponse,
            getStream: () => ({
                status: 200,
                headers,
                arrayBuffer: async () => new TextEncoder().encode('hi').buffer,
            }),
        };

        const received = await res.receive();

        assert.strictEqual(received.status, 200);
        assert.strictEqual(received.body.toString(), 'hi');
    });

    it('receive rejects when arrayBuffer rejects', async () => {
        const res = {
            ...clientBufferResponse,
            getStream: () => ({
                arrayBuffer: async () => {
                    throw new Error('boom');
                },
            }),
        };

        await assert.rejects(
            res.receive(),
            (e) => e.cause?.code === 'RESPONSE_ERROR',
        );
    });

    it('receive rejects when getStream throws', async () => {
        const res = {
            ...clientBufferResponse,
            getStream: () => {
                throw new Error('boom');
            },
        };

        await assert.rejects(
            res.receive(),
            (e) => e.cause?.code === 'RESPONSE_ERROR',
        );
    });
});
