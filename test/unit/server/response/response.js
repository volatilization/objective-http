/* node:coverage disable */

const { describe, it } = require('node:test');
const assert = require('node:assert');

const serverResponse = require('../../../../src/js/server/response/response');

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
