import { describe, it, expect } from 'bun:test';

import errorBufferResponse from '../../../../../../src/js/server/response/buffer/error/errorBufferResponse.js';

describe('server error buffer response', () => {
    it('getError returns the error', () => {
        const error = new Error('boom');
        const res = { ...errorBufferResponse, error };

        expect(res.getError()).toBe(error);
    });

    it('getBuffer returns the error message', () => {
        const res = { ...errorBufferResponse, error: new Error('boom') };

        expect(res.getBuffer()).toBe('boom');
    });

    it('getStatus maps the error through errorMap', () => {
        const res = {
            ...errorBufferResponse,
            error: new Error('boom', { cause: { code: 'INVALID_REQUEST' } }),
            errorMap: (e) => (e.cause?.code === 'INVALID_REQUEST' ? 400 : 500),
        };

        expect(res.getStatus()).toBe(400);
    });

    it('getStatus falls back to 500 without an errorMap', () => {
        const res = { ...errorBufferResponse, error: new Error('boom') };

        expect(res.getStatus()).toBe(500);
    });
});
