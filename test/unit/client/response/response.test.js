/* node:coverage disable */

import { describe, it } from 'node:test';
import assert from 'node:assert';

import clientResponse from '../../../../src/js/client/response/response.js';

describe('client response', () => {
    it('getBody returns the stream body', () => {
        const res = { ...clientResponse, getStream: () => ({ body: 'body' }) };

        assert.strictEqual(res.getBody(), 'body');
    });

    it('ok reflects the status', () => {
        assert.strictEqual({ ...clientResponse, status: 200 }.ok(), true);
        assert.strictEqual({ ...clientResponse, status: 500 }.ok(), false);
    });

    it('receive resolves status and headers without buffering', async () => {
        const headers = new Headers({ x: 'y' });
        const res = {
            ...clientResponse,
            getStream: () => ({ status: 200, headers }),
        };

        const received = await res.receive();

        assert.strictEqual(received.getStatus(), 200);
        assert.deepEqual(Object.fromEntries(received.getHeaders()), { x: 'y' });
    });
});
