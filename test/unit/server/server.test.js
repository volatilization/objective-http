import adam from 'objective-gen';

import { describe, it, expect } from 'bun:test';

import server from '../../../src/js/server/server.js';

async function catchRejection(promise) {
    return await promise.then(
        () => null,
        (error) => error,
    );
}

describe('server', () => {
    it('getters', () => {
        const srv = {
            ...server,
            endpoint: 'endpoint',
            errorResponse: 'errorResponse',
            options: 'options',
        };

        expect(srv.getEndpoint()).toBe('endpoint');
        expect(srv.getErrorResponse()).toBe('errorResponse');
        expect(srv.getOptions()).toBe('options');
    });

    it('getOrigin', () => {
        const srv = {
            ...adam,
            ...server,
            endpoint: 'endpoint',
            errorResponse: 'errorResponse',
            options: 'options',
        };

        const origin = srv.getOrigin();

        expect(origin.endpoint).toBe('endpoint');
        expect(origin.errorResponse).toBe('errorResponse');
        expect(origin.options).toBe('options');
    });

    it('start rejects when the transport cannot initialize', async () => {
        const error = await catchRejection({ ...server }.start());

        expect(error).toBeInstanceOf(Error);
        expect(error.cause?.code).toBe('SERVER_INIT_FAIL');
    });

    it('stop resolves with the instance cleared', async () => {
        const srv = { ...server, instance: { stop() {} } };

        const result = await srv.stop();

        expect(result.instance).toBeUndefined();
    });

    it('stop rejects when instance.stop throws', async () => {
        const srv = {
            ...server,
            instance: {
                stop() {
                    throw new Error('boom');
                },
            },
        };

        const error = await catchRejection(srv.stop());

        expect(error.cause?.code).toBe('SERVER_SHUTDOWN_FAIL');
    });
});
