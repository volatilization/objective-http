import { describe, it, expect } from 'bun:test';

import bufferResponse from '../../../../../src/js/server/response/buffer/bufferResponse.js';

describe('server buffer response', () => {
    it('getBuffer returns the body', () => {
        const res = { ...bufferResponse, body: Buffer.from('hi') };

        expect(res.getBuffer()).toBe(res.body);
    });

    it('getBody returns the buffer', () => {
        const res = { ...bufferResponse, body: Buffer.from('hi') };

        expect(res.getBody()).toBe(res.body);
    });

    it('getHeaders consults the origin headers', () => {
        const originHeaders = { 'content-type': 'text/plain' };
        const res = {
            ...bufferResponse,
            body: Buffer.from('hello'),
            getOrigin: () => ({ getHeaders: () => originHeaders }),
        };

        expect(res.getHeaders()).toBe(originHeaders);
    });

    it('getHeaders passes the body through the proxy', () => {
        let received;
        const res = {
            ...bufferResponse,
            body: Buffer.from('hello'),
            getOrigin: (proxy) => ({
                getHeaders: () => {
                    received = proxy.body;
                    return {};
                },
            }),
        };

        res.getHeaders();

        expect(received).toBe(res.body);
    });
});
