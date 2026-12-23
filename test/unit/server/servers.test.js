import { describe, it, expect } from 'bun:test';

import serverTree from '../../../src/js/server/index.js';

const { server, servers } = serverTree;

async function catchRejection(promise) {
    return await promise.then(
        () => null,
        (error) => error,
    );
}

function makeServer(order, name, failOnStart = false) {
    return {
        ...server,
        async start() {
            order.push(`start:${name}`);

            if (failOnStart) {
                throw new Error(`${name} failed`);
            }

            return { ...this, instance: { name } };
        },
        async stop() {
            order.push(`stop:${name}`);

            return { ...this, instance: undefined };
        },
    };
}

describe('servers', () => {
    it('getThreads', () => {
        const srvs = { ...servers, threads: 3 };

        expect(srvs.getThreads()).toEqual(3);
    });

    it('getThreads from options', () => {
        const srvs = {
            ...servers,
            origin: makeServer([], 'a'),
            options: { x: 1, threads: 2 },
        };

        expect(srvs.getThreads()).toEqual(2);
    });

    it('getOrigin', () => {
        const srvs = {
            ...servers,
            origin: makeServer([], 'a'),
            threads: 1,
        };

        expect(srvs.getOrigin().threads).toEqual(1);
    });

    it('starts every server sequentially', async () => {
        const order = [];
        const srvs = {
            ...servers,
            origin: makeServer(order, 'a'),
            threads: 2,
        };

        const result = await srvs.start();

        expect(order).toEqual(['start:a', 'start:a']);
        expect(result.instance.map((srv) => srv.instance)).toEqual([
            { name: 'a' },
            { name: 'a' },
        ]);
        expect(
            result.instance.map((srv) => srv.getOptions().reusePort),
        ).toEqual([true, true]);
    });

    it('stops the started servers and rejects when one fails', async () => {
        const order = [];
        const failing = {
            ...servers,
            origin: makeServer(order, 'b', true),
            threads: 3,
        };

        const error = await catchRejection(failing.start());

        expect(order).toEqual(['start:b']);
        expect(error).toBeInstanceOf(Error);
        expect(error.cause?.code).toBe('SERVERS_INIT_FAIL');
        expect(error.message).toBe('Servers initializing error');
        expect(error.cause?.error.message).toBe('b failed');
    });

    it('stops the already started servers when a later one fails', async () => {
        const order = [];
        let startedCount = 0;
        const origin = {
            getOptions() {
                return this.options;
            },
            async start() {
                const name = `a${++startedCount}`;
                order.push(`start:${name}`);

                if (startedCount === 2) {
                    throw new Error(`${name} failed`);
                }

                return { ...this, instance: { name } };
            },
            async stop() {
                order.push(`stop:${this.instance.name}`);

                return { ...this, instance: undefined };
            },
        };
        const failing = {
            ...servers,
            origin,
            threads: 2,
        };

        const error = await catchRejection(failing.start());

        expect(order).toEqual(['start:a1', 'start:a2', 'stop:a1']);
        expect(error.cause?.code).toBe('SERVERS_INIT_FAIL');
    });

    it('stops the started servers and clears the instance', async () => {
        const order = [];
        const started = [makeServer(order, 'a'), makeServer(order, 'b')];
        const srvs = { ...servers, instance: started };

        const result = await srvs.stop();

        expect(order).toEqual(['stop:a', 'stop:b']);
        expect(result.instance).toBeUndefined();
    });

    it('stop resolves with the instance cleared when nothing was started', async () => {
        const order = [];
        const srvs = {
            ...servers,
            origin: makeServer(order, 'a'),
            threads: 1,
        };

        const result = await srvs.stop();

        expect(order).toEqual([]);
        expect(result.instance).toBeUndefined();
    });

    it('stop rejects when a server shutdown fails', async () => {
        const failing = {
            async stop() {
                throw new Error('shutdown failed');
            },
        };
        const srvs = { ...servers, instance: [failing] };

        const error = await catchRejection(srvs.stop());

        expect(error).toBeInstanceOf(Error);
        expect(error.cause?.code).toBe('SERVERS_SHUTDOWN_FAIL');
    });
});
