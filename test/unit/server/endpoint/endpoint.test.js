/* node:coverage disable */

import adam from '../../../../src/js/adam.js';

import { describe, it } from 'node:test';
import assert from 'node:assert';

import endpoint from '../../../../src/js/server/endpoint/endpoint.js';

describe('server endpoint', () => {
    it('getOrigin', () => {
        const ep = {
            ...adam,
            ...endpoint,
            request: 'request',
            response: 'response',
            implementation: 'implementation',
        };

        const origin = ep.getOrigin();

        assert.strictEqual(origin.request, 'request');
        assert.strictEqual(origin.response, 'response');
        assert.strictEqual(origin.implementation, 'implementation');
    });
});
