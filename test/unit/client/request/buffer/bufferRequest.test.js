import { describe, it, expect } from 'bun:test';

import clientBufferRequest from '../../../../../src/js/client/request/buffer/bufferRequest.js';

describe('client buffer request', () => {
    it('getBuffer returns the body', () => {
        const req = { ...clientBufferRequest, body: Buffer.from('hi') };

        expect(req.getBuffer()).toBe(req.body);
    });

    it('getBody returns the buffer directly', () => {
        const req = { ...clientBufferRequest, body: Buffer.from('hi') };

        expect(req.getBody()).toBe(req.body);
    });

    it('getOptions adds content-length', () => {
        const req = {
            ...clientBufferRequest,
            body: Buffer.from('hello'),
            getOrigin: () => ({ getOptions: () => ({ method: 'POST' }) }),
        };

        const options = req.getOptions();

        expect(options.method).toBe('POST');
        expect(options.headers['content-length']).toBe(5);
    });

    it('getOptions adds zero content-length without a buffer', () => {
        const req = {
            ...clientBufferRequest,
            body: null,
            getOrigin: () => ({ getOptions: () => ({ method: 'POST' }) }),
        };

        const options = req.getOptions();

        expect(options.method).toBe('POST');
        expect(options.headers['content-length']).toBe(0);
    });
});
