/* node:coverage disable */

import adam from '../../../../src/js/adam.js';

import { describe, it } from 'node:test';
import assert from 'node:assert';

import server from '../../../../src/js/bun/server/server.js';

describe('bun server', () => {
    it('getters', () => {
        const srv = {
            ...server,
            endpoint: 'endpoint',
            errorResponse: 'errorResponse',
            options: 'options',
        };

        assert.strictEqual(srv.getEndpoint(), 'endpoint');
        assert.strictEqual(srv.getErrorResponse(), 'errorResponse');
        assert.strictEqual(srv.getOptions(), 'options');
    });

    it('getOrigin', () => {
        const srv = {
            ...adam,
            ...server,
            endpoint: 'endpoint',
            errorResponse: 'errorResponse',
            options: 'options',
        };

        const origin = srv.getOrigin();

        assert.strictEqual(origin.endpoint, 'endpoint');
        assert.strictEqual(origin.errorResponse, 'errorResponse');
        assert.strictEqual(origin.options, 'options');
    });

    it('getRoutes wraps endpoint routes with error handling', async () => {
        const srv = {
            ...server,
            getEndpoint: () => ({
                getRoutes: () => ({
                    '/test': {
                        GET: async () => ({ status: 200 }),
                        POST: async () => {
                            throw new Error('boom');
                        },
                    },
                }),
            }),
            getErrorResponse: () => ({
                send() {
                    return { handled: true };
                },
            }),
        };

        const routes = srv.getRoutes();

        assert.deepEqual(await routes['/test'].GET(), { status: 200 });
        assert.deepEqual(await routes['/test'].POST(), { handled: true });
    });

    it('start rejects when the transport cannot initialize', async () => {
        await assert.rejects(
            { ...server }.start(),
            (e) => e.cause?.code === 'SERVER_INIT_FAIL',
        );
    });

    it('stop resolves with the instance cleared', async () => {
        const srv = { ...server, instance: { stop() {} } };

        const result = await srv.stop();

        assert.strictEqual(result.instance, undefined);
    });

    it('stop rejects when instance.stop throws', async () => {
        const srv = {
            ...server,
            instance: {
                stop() {
                    throw new Error('boom');
                },
            },
        };

        await assert.rejects(
            srv.stop(),
            (e) => e.cause?.code === 'SERVER_SHUTDOWN_FAIL',
        );
    });
});
