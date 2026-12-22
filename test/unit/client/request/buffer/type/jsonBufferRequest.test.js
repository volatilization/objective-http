import { describe, it, expect } from 'bun:test';

import jsonBufferRequest from '../../../../../../src/js/client/request/buffer/type/jsonBufferRequest.js';

describe('client json buffer request', () => {
    it('getBuffer stringifies the body', () => {
        const req = { ...jsonBufferRequest, body: { x: 'x0' } };

        expect(req.getBuffer()).toBe('{"x":"x0"}');
    });

    it('getOptions adds content-type over the origin options', () => {
        const req = {
            ...jsonBufferRequest,
            body: { x: 'x0' },
            getOrigin: (proxy) => ({
                getOptions: () => ({
                    method: 'POST',
                    headers: {
                        'content-length': Buffer.byteLength(proxy.body),
                    },
                }),
            }),
        };

        expect(req.getOptions()).toEqual({
            method: 'POST',
            headers: {
                'content-length': 10,
                'content-type': 'application/json',
            },
        });
    });
});
