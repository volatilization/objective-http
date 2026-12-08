/* node:coverage disable */

import adam from '../../../src/js/adam.js';

import { describe, it } from 'node:test';
import assert from 'node:assert';

import server from '../../../src/js/server/server.js';

describe('server', () => {
    it('start rejects when createServer throws', async () => {
        const srv = {
            ...server,
            getHttp: () => ({
                createServer: () => {
                    throw new Error('boom');
                },
            }),
        };

        await assert.rejects(
            srv.start(),
            (e) => e.cause?.code === 'SERVER_INIT_FAIL',
        );
    });

    it('stop rejects when close throws', async () => {
        const srv = {
            ...server,
            instance: {
                close: () => {
                    throw new Error('boom');
                },
            },
        };

        await assert.rejects(
            srv.stop(),
            (e) => e.cause?.code === 'SERVER_SHUTDOWN_FAIL',
        );
    });

    it('getOrigin', () => {
        const srv = {
            ...adam,
            ...server,
            http: 'http',
            endpoint: 'endpoint',
            errorResponse: 'errorResponse',
            options: 'options',
        };

        const origin = srv.getOrigin();

        assert.strictEqual(origin.http, 'http');
        assert.strictEqual(origin.endpoint, 'endpoint');
        assert.strictEqual(origin.errorResponse, 'errorResponse');
        assert.strictEqual(origin.options, 'options');
    });
});
