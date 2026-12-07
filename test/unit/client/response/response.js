/* node:coverage disable */

const { describe, it } = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');

const clientResponse = require('../../../../src/js/client/response/response');

describe('client response', () => {
    it('getBody returns stream', () => {
        const stream = new EventEmitter();
        const res = { ...clientResponse, stream };

        assert.strictEqual(res.getBody(), stream);
    });

    it('recive resolves without buffering', async () => {
        const stream = { statusCode: 200, headers: { x: 'y' } };
        const res = { ...clientResponse, stream };

        const recived = await res.recive();

        assert.strictEqual(recived.getStatus(), 200);
        assert.deepEqual(Object.fromEntries(recived.getHeaders()), { x: 'y' });
    });
});
