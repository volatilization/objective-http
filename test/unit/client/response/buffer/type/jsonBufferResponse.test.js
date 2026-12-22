import { describe, it, expect } from 'bun:test';

import clientJsonBufferResponse from '../../../../../../src/js/client/response/buffer/type/jsonBufferResponse.js';

function catchError(fn) {
    try {
        fn();
        return null;
    } catch (error) {
        return error;
    }
}

describe('client json buffer response', () => {
    function build(body) {
        return {
            ...clientJsonBufferResponse,
            getOrigin: () => ({ getBody: () => body }),
        };
    }

    it('getBody returns empty body', () => {
        const res = build(Buffer.alloc(0));

        expect(res.getBody().length).toBe(0);
    });

    it('getBody parses valid json', () => {
        expect(build(Buffer.from('{"x":"x0"}')).getBody()).toEqual({ x: 'x0' });
    });

    it('getBody throws RESPONSE_ERROR on invalid json', () => {
        const error = catchError(() =>
            build(Buffer.from('not json')).getBody(),
        );

        expect(error).toBeInstanceOf(Error);
        expect(error.cause?.code).toBe('RESPONSE_ERROR');
    });

    it('getBody rethrows non-syntax errors', () => {
        const error = catchError(() => build(null).getBody());

        expect(error).toBeInstanceOf(TypeError);
    });
});
