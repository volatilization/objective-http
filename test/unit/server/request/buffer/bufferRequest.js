/* node:coverage disable */

const { describe, it } = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');

const serverBufferRequest = require('../../../../../src/js/server/request/buffer/bufferRequest');

describe('server buffer request', () => {
    it('recive rejects on stream error', async () => {
        const stream = new EventEmitter();
        const req = { ...serverBufferRequest, getStream: () => stream };

        const promise = req.recive();
        stream.emit('error', new Error('boom'));

        await assert.rejects(promise, (e) => e.cause?.code === 'REQUEST_ERROR');
    });

    it('recive rejects when getStream throws', async () => {
        const req = {
            ...serverBufferRequest,
            getStream: () => {
                throw new Error('boom');
            },
        };

        await assert.rejects(
            req.recive(),
            (e) => e.cause?.code === 'REQUEST_ERROR',
        );
    });
});
