/* node:coverage disable */

const { describe, it } = require('node:test');
const assert = require('node:assert');

const endpoint = require('../../../../src/js/server/endpoint/endpoint');

describe('server endpoint', () => {
    it('getOrigin', () => {
        const ep = {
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
