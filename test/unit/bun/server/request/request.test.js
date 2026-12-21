/* node:coverage disable */

import adam from '../../../../../src/js/adam.js';

import { describe, it } from 'node:test';
import assert from 'node:assert';

import request from '../../../../../src/js/bun/server/request/request.js';

describe('bun server request', () => {
    it('getStream', () => {
        const req = { ...request, stream: 'stream' };

        assert.strictEqual(req.getStream(), 'stream');
    });

    it('getOrigin', () => {
        const req = { ...adam, ...request, stream: 'stream' };

        assert.strictEqual(req.getOrigin().stream, 'stream');
    });

    it('receive returns itself', () => {
        const req = { ...request, stream: 'stream' };

        assert.strictEqual(req.receive(), req);
    });

    it('getQuery parses the stream url', () => {
        const req = {
            ...request,
            getStream: () => ({ url: 'http://localhost:3000/test?x=x0' }),
        };

        assert.strictEqual(req.getQuery().get('x'), 'x0');
    });

    it('getHeaders returns the stream headers', () => {
        const headers = new Headers({ 'content-type': 'text/plain' });
        const req = { ...request, getStream: () => ({ headers }) };

        assert.strictEqual(req.getHeaders(), headers);
    });

    it('getBody returns the stream body', () => {
        const req = { ...request, getStream: () => ({ body: 'body' }) };

        assert.strictEqual(req.getBody(), 'body');
    });
});
