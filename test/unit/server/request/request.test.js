/* node:coverage disable */

import adam from '../../../../src/js/adam.js';

import { describe, it } from 'node:test';
import assert from 'node:assert';

import request from '../../../../src/js/server/request/request.js';

describe('server request', () => {
    it('getUrl parses once and caches', () => {
        const req = { ...request, getStream: () => ({ url: '/test?x=x0' }) };

        const url = req.getUrl();

        assert.strictEqual(url.pathname, '/test');
        assert.strictEqual(url.searchParams.get('x'), 'x0');
        assert.strictEqual(req.getUrl(), url);
    });

    it('getQuery returns the parsed search params', () => {
        const req = { ...request, getStream: () => ({ url: '/test?x=x0' }) };

        assert.strictEqual(req.getQuery().get('x'), 'x0');
    });

    it('getRoute returns method and path', () => {
        const req = {
            ...request,
            getStream: () => ({ method: 'GET', url: '/users/1' }),
        };

        assert.deepEqual(req.getRoute(), { method: 'GET', path: '/users/1' });
    });

    it('getHeaders wraps the stream headers', () => {
        const req = {
            ...request,
            getStream: () => ({ headers: { 'content-type': 'text/plain' } }),
        };

        assert.strictEqual(req.getHeaders().get('content-type'), 'text/plain');
    });

    it('getBody returns the stream', () => {
        const req = { ...request, getStream: () => 'stream' };

        assert.strictEqual(req.getBody(), 'stream');
    });

    it('receive returns itself', () => {
        const req = { ...request, stream: 'stream' };

        assert.strictEqual(req.receive(), req);
    });

    it('getOrigin returns the stream', () => {
        const req = { ...adam, ...request, stream: 'stream' };

        assert.strictEqual(req.getOrigin().stream, 'stream');
    });
});
