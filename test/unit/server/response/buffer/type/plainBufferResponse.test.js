import { describe, it, expect } from 'bun:test';

import bufferResponse from '../../../../../../src/js/server/response/buffer/bufferResponse.js';
import plainBufferResponse from '../../../../../../src/js/server/response/buffer/type/plainBufferResponse.js';

describe('server plain buffer response', () => {
    it('getHeaders adds the plain text content-type', () => {
        const res = {
            ...bufferResponse,
            ...plainBufferResponse,
            getOrigin: () => ({ getHeaders: () => ({ 'content-length': 5 }) }),
        };

        expect(res.getHeaders()).toEqual({
            'content-length': 5,
            'content-type': 'text/plain; charset=utf-8',
        });
    });
});
