/* node:coverage disable */

const { describe, it } = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');

const clientBufferResponse = require('../../../../../src/js/client/response/buffer/bufferResponse');

describe('client buffer response', () => {
    it('receive rejects on stream error', async () => {
        const stream = new EventEmitter();
        const res = { ...clientBufferResponse, getStream: () => stream };

        const promise = res.receive();
        stream.emit('error', new Error('boom'));

        await assert.rejects(
            promise,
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
