import { describe, it, expect } from 'bun:test';

import response from '../../../../../../src/js/server/response/response.js';
import jsonBufferResponse from '../../../../../../src/js/server/response/buffer/type/jsonBufferResponse.js';

describe('server json buffer response', () => {
    function build(body, status = 201) {
        return {
            ...response,
            ...jsonBufferResponse,
            status,
            body,
            getOrigin: () => ({ getHeaders: () => ({ 'x-origin': 'y' }) }),
        };
    }

    it('getBody returns the raw body', () => {
        const body = { x: 'x0' };
        const res = build(body);

        expect(res.getBody()).toBe(body);
    });

    it('getHeaders adds content-type over the origin headers', () => {
        expect(build({ x: 'x0' }).getHeaders()).toEqual({
            'x-origin': 'y',
            'content-type': 'application/json',
        });
    });

    it('send returns a Response with the serialized body', async () => {
        const result = build({ x: 'x0' }).send();

        expect(result).toBeInstanceOf(Response);
        expect(result.status).toBe(201);
        expect(result.headers.get('content-type')).toBe('application/json');
        await expect(result.text()).resolves.toBe('{"x":"x0"}');
    });
});
