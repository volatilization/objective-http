/* node:coverage disable */

import adam from '../../../../src/js/adam.js';

import { describe, it } from 'node:test';
import assert from 'node:assert';

import endpoints from '../../../../src/js/server/endpoint/endpoints.js';

describe('server endpoints', () => {
    it('getAll', () => {
        const eps = { ...endpoints, all: [1, 2, 3] };

        assert.deepEqual(eps.getAll(), [1, 2, 3]);
    });

    it('getOrigin', () => {
        const eps = { ...adam, ...endpoints, all: [1] };

        assert.deepEqual(eps.getOrigin().all, [1]);
    });
});
