import adam from 'objective-gen';

import { describe, it, expect } from 'bun:test';

import request from '../../../../src/js/server/request/request.js';

describe('server request', () => {
    it('getStream', () => {
        const req = { ...request, stream: 'stream' };

        expect(req.getStream()).toBe('stream');
    });

    it('getOrigin', () => {
        const req = { ...adam, ...request, stream: 'stream' };

        expect(req.getOrigin().stream).toBe('stream');
    });

    it('receive returns itself', () => {
        const req = { ...request, stream: 'stream' };

        expect(req.receive()).toBe(req);
    });

    it('getQuery parses the stream url', () => {
        const req = {
            ...request,
            getStream: () => ({ url: 'http://localhost:3000/test?x=x0' }),
        };

        expect(req.getQuery().get('x')).toBe('x0');
    });

    it('getHeaders returns the stream headers', () => {
        const headers = new Headers({ 'content-type': 'text/plain' });
        const req = { ...request, getStream: () => ({ headers }) };

        expect(req.getHeaders()).toBe(headers);
    });

    it('getBody returns the stream body', () => {
        const req = { ...request, getStream: () => ({ body: 'body' }) };

        expect(req.getBody()).toBe('body');
    });
});
