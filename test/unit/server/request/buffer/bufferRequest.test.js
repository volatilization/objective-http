/* node:coverage disable */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { Readable } from 'node:stream';

import serverBufferRequest from '../../../../../src/js/server/request/buffer/bufferRequest.js';

describe('server buffer request', () => {
    it('receive resolves the buffered body', async () => {
        const stream = Readable.from([
            Buffer.from('hello'),
            Buffer.from(' world'),
        ]);
        const req = { ...serverBufferRequest, getStream: () => stream };

        const result = await req.receive();

        assert.strictEqual(result.body.toString(), 'hello world');
    });

    it('receive rejects on stream error', async () => {
        const stream = new Readable({
            read() {
                this.destroy(new Error('boom'));
            },
        });
        const req = { ...serverBufferRequest, getStream: () => stream };

        await assert.rejects(
            req.receive(),
            (e) => e.cause?.code === 'REQUEST_ERROR',
        );
    });

    it('receive rejects when getStream throws', async () => {
        const req = {
            ...serverBufferRequest,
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
