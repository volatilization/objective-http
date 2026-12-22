import { describe, it, expect } from 'bun:test';

import clientResponse from '../../../../src/js/client/response/response.js';

describe('client response', () => {
    it('getBody returns the stream body', () => {
        const res = { ...clientResponse, getStream: () => ({ body: 'body' }) };

        expect(res.getBody()).toBe('body');
    });

    it('ok reflects the status', () => {
        expect({ ...clientResponse, status: 200 }.ok()).toBe(true);
        expect({ ...clientResponse, status: 500 }.ok()).toBe(false);
    });

    it('receive resolves status and headers without buffering', async () => {
        const headers = new Headers({ x: 'y' });
        const res = {
            ...clientResponse,
            getStream: () => ({ status: 200, headers }),
        };

        const received = await res.receive();

        expect(received.getStatus()).toBe(200);
        expect(Object.fromEntries(received.getHeaders())).toEqual({ x: 'y' });
    });
});
