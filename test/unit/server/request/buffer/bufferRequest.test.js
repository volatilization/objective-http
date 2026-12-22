import adam from 'objective-gen';

import { describe, it, expect } from 'bun:test';

import bufferRequest from '../../../../../src/js/server/request/buffer/bufferRequest.js';

async function catchRejection(promise) {
    return await promise.then(
        () => null,
        (error) => error,
    );
}

describe('server buffer request', () => {
    it('getBody returns the buffered body', () => {
        const req = { ...bufferRequest, body: Buffer.from('hi') };

        expect(req.getBody()).toBe(req.body);
    });

    it('getOrigin returns the body', () => {
        const req = { ...adam, ...bufferRequest, body: Buffer.from('hi') };

        expect(req.getOrigin().body).toBe(req.body);
    });

    it('receive resolves body from stream text', async () => {
        const req = {
            ...bufferRequest,
            getStream: () => ({ text: async () => 'hello' }),
        };

        const result = await req.receive();

        expect(result.body.toString()).toBe('hello');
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

        const error = await catchRejection(req.receive());

        expect(error.cause?.code).toBe('REQUEST_ERROR');
    });

    it('receive rejects when getStream throws', async () => {
        const req = {
            ...bufferRequest,
            getStream: () => {
                throw new Error('boom');
            },
        };

        const error = await catchRejection(req.receive());

        expect(error.cause?.code).toBe('REQUEST_ERROR');
    });
});
