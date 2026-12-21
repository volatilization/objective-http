/* node:coverage disable */

import adam from '../../../../../src/js/adam.js';

import { describe, it } from 'node:test';
import assert from 'node:assert';

import endpoints from '../../../../../src/js/bun/server/endpoint/endpoints.js';

describe('bun server endpoints', () => {
    it('getAll', () => {
        const eps = { ...endpoints, all: [1, 2, 3] };

        assert.deepEqual(eps.getAll(), [1, 2, 3]);
    });

    it('getOrigin', () => {
        const eps = { ...adam, ...endpoints, all: [1] };

        assert.deepEqual(eps.getOrigin().all, [1]);
    });

    it('init returns itself', () => {
        const eps = { ...endpoints, all: [] };

        assert.strictEqual(eps.init(), eps);
    });

    it('getRoutes builds a route table', async () => {
        let received;
        const eps = {
            ...endpoints,
            all: [
                {
                    getRoute: () => ({ method: 'GET', path: '/users/:id' }),
                    getRequest: () => ({ base: true }),
                    handle: async function () {
                        received = this.request;
                        return 'ok';
                    },
                },
            ],
        };

        const routes = eps.getRoutes();

        assert.strictEqual(typeof routes['/users/:id'].GET, 'function');
        assert.strictEqual(
            await routes['/users/:id'].GET({ params: { id: '42' } }),
            'ok',
        );
        assert.strictEqual(received.base, true);
        assert.deepEqual(received.pathParams, { id: '42' });
        assert.strictEqual(received.stream.params.id, '42');
    });
});
