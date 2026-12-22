import { describe, it, expect } from 'bun:test';

import clientBufferResponse from '../../../../../src/js/client/response/buffer/bufferResponse.js';

async function catchRejection(promise) {
    return await promise.then(
        () => null,
        (error) => error,
    );
}

describe('client buffer response', () => {
    it('getBody returns the buffered body', () => {
        const res = { ...clientBufferResponse, body: Buffer.from('hi') };

        expect(res.getBody()).toBe(res.body);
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

        expect(received.status).toBe(200);
        expect(received.body.toString()).toBe('hi');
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

        const error = await catchRejection(res.receive());

        expect(error.cause?.code).toBe('RESPONSE_ERROR');
    });

    it('receive rejects when getStream throws', async () => {
        const res = {
            ...clientBufferResponse,
            getStream: () => {
                throw new Error('boom');
            },
        };

        const error = await catchRejection(res.receive());

        expect(error.cause?.code).toBe('RESPONSE_ERROR');
    });
});
