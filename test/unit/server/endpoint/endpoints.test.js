import adam from 'objective-gen';

import { describe, it, expect } from 'bun:test';

import endpoints from '../../../../src/js/server/endpoint/endpoints.js';

describe('server endpoints', () => {
    it('getAll', () => {
        const eps = { ...endpoints, all: [1, 2, 3] };

        expect(eps.getAll()).toEqual([1, 2, 3]);
    });

    it('getOrigin', () => {
        const eps = { ...adam, ...endpoints, all: [1] };

        expect(eps.getOrigin().all).toEqual([1]);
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

        expect(typeof routes['/users/:id'].GET).toBe('function');
        await expect(
            routes['/users/:id'].GET({ params: { id: '42' } }),
        ).resolves.toBe('ok');
        expect(received.base).toBe(true);
        expect(received.pathParams).toEqual({ id: '42' });
        expect(received.stream.params.id).toBe('42');
    });
});
