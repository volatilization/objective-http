/* node:coverage disable */

import { describe, it } from 'node:test';
import assert from 'node:assert';

import serverResponse from '../../../../src/js/server/response/response.js';

describe('server response', () => {
    it('send ends without body', () => {
        const stream = {
            writeHead() {},
            end() {
                this.ended = true;
            },
        };
        const res = {
            ...serverResponse,
            getStream: () => stream,
            status: 200,
            headers: {},
        };

        res.send();

        assert.strictEqual(stream.ended, true);
    });
});
