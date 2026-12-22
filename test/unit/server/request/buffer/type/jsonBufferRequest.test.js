import { describe, it, expect } from 'bun:test';

import jsonBufferRequest from '../../../../../../src/js/server/request/buffer/type/jsonBufferRequest.js';

describe('server json buffer request', () => {
    function build(body) {
        return {
            ...jsonBufferRequest,
            getOrigin: () => ({
                getQuery: () => new URLSearchParams({ x: 'x0' }),
                getHeaders: () => new Headers({ 'content-type': 'text/plain' }),
                getBody: () => body,
            }),
        };
    }

    function catchError(fn) {
        try {
            fn();
            return null;
        } catch (error) {
            return error;
        }
    }

    it('getQuery returns a plain object', () => {
        expect(build(Buffer.alloc(0)).getQuery()).toEqual({ x: 'x0' });
    });

    it('getHeaders returns a plain object', () => {
        expect(build(Buffer.alloc(0)).getHeaders()).toEqual({
            'content-type': 'text/plain',
        });
    });

    it('getBody parses the json buffer', () => {
        expect(build(Buffer.from('{"x":"x0"}')).getBody()).toEqual({ x: 'x0' });
    });

    it('getBody returns an empty buffer as is', () => {
        const buffer = Buffer.alloc(0);

        expect(build(buffer).getBody()).toBe(buffer);
    });

    it('getBody throws INVALID_REQUEST on invalid json', () => {
        const error = catchError(() =>
            build(Buffer.from('not json')).getBody(),
        );

        expect(error).toBeInstanceOf(Error);
        expect(error.cause?.code).toBe('INVALID_REQUEST');
    });

    it('getBody rethrows non-syntax errors', () => {
        const body = {
            length: 5,
            toString() {
                throw new TypeError('boom');
            },
        };

        const error = catchError(() => build(body).getBody());

        expect(error).toBeInstanceOf(TypeError);
    });
});
