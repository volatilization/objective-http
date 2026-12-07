/* node:coverage disable */

const { describe, it } = require('node:test');
const assert = require('node:assert');

const endpoints = require('../../../../src/js/server/endpoint/endpoints');

describe('server endpoints', () => {
    it('getAll', () => {
        const eps = { ...endpoints, all: [1, 2, 3] };

        assert.deepEqual(eps.getAll(), [1, 2, 3]);
    });

    it('getOrigin', () => {
        const eps = { ...endpoints, all: [1] };

        assert.deepEqual(eps.getOrigin().all, [1]);
    });
});
