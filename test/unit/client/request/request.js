/* node:coverage disable */

const { describe, it } = require('node:test');
const assert = require('node:assert');

const clientRequest = require('../../../../src/js/client/request/request');

describe('client request', () => {
    it('getBody', () => {
        const req = { ...clientRequest, body: 'body' };

        assert.strictEqual(req.getBody(), 'body');
    });
});
