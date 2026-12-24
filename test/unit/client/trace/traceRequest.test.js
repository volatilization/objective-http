import { describe, it, expect, afterEach, beforeEach } from 'bun:test';

import clientTraceTree from '../../../../src/js/client/trace/index.js';

import clientTree from '../../../../src/js/client/index.js';

const {
    response: { response },
} = clientTree;

const {
    request: { traceRequest },
} = clientTraceTree;

function createFakeTracer() {
    const spans = [];

    return {
        spans,
        startSpan(name, options = {}, traceContext) {
            const span = {
                name,
                options,
                traceContext,
                attributes: { ...(options.attributes ?? {}) },
                status: undefined,
                exceptions: [],
                ended: false,

                setAttributes(attributes) {
                    Object.assign(this.attributes, attributes);
                },

                setStatus(status) {
                    this.status = status;
                },

                recordException(error) {
                    this.exceptions.push(error);
                },

                end() {
                    this.ended = true;
                },
            };

            spans.push(span);

            return span;
        },
    };
}

const propagator = {
    inject(carrier) {
        return { ...carrier, traceparent: '00-trace-span-01' };
    },
};

const realFetch = globalThis.fetch;
const fetchCalls = [];
let fetchResponse = async () => new Response('ok', { status: 200 });

function mockFetch() {
    globalThis.fetch = async (url, options) => {
        fetchCalls.push({ url, options });

        return fetchResponse(url, options);
    };
}

afterEach(() => {
    globalThis.fetch = realFetch;
    fetchCalls.length = 0;
    fetchResponse = async () => new Response('ok', { status: 200 });
});

describe('traceRequest', () => {
    beforeEach(() => {
        mockFetch();
    });

    it('spans the request and injects propagation headers', async () => {
        const tracer = createFakeTracer();

        const traced = {
            ...traceRequest,
            tracer,
            propagator,
            url: 'http://127.0.0.1:8200/test',
            options: { method: 'POST', headers: { 'x-custom': '1' } },
            body: 'payload',
            response,
        };

        const received = await traced.send();

        expect(received.status).toBe(200);
        expect(received.ok()).toBe(true);

        const span = tracer.spans.at(-1);

        expect(span.name).toBe('POST /test');
        expect(span.options.kind).toBe(3);
        expect(span.attributes['http.request.method']).toBe('POST');
        expect(span.attributes['url.full']).toBe('http://127.0.0.1:8200/test');
        expect(span.attributes['http.response.status_code']).toBe(200);
        expect(span.ended).toBe(true);
        expect(span.status).toBeUndefined();

        expect(fetchCalls.at(-1).options.headers).toEqual({
            'x-custom': '1',
            traceparent: '00-trace-span-01',
        });
    });

    it('records the exception and sets the error status', async () => {
        fetchResponse = async () => {
            throw new Error('connection refused');
        };

        const tracer = createFakeTracer();

        const traced = {
            ...traceRequest,
            tracer,
            propagator,
            url: 'http://127.0.0.1:8200/test',
            options: {},
            response,
            traceContext: { traceparent: '00-parent' },
        };

        const error = await traced.send().then(
            () => null,
            (e) => e,
        );

        expect(error.message).toBe('Client request error');

        const span = tracer.spans.at(-1);

        expect(span.traceContext).toEqual({ traceparent: '00-parent' });
        expect(span.exceptions.at(-1).message).toBe('connection refused');
        expect(span.status.code).toBe(2);
        expect(span.ended).toBe(true);
    });

    it('keeps the default GET method in the span name', async () => {
        const tracer = createFakeTracer();

        const traced = {
            ...traceRequest,
            tracer,
            propagator,
            url: 'http://127.0.0.1:8200/',
            options: {},
            response,
        };

        await traced.send();

        expect(tracer.spans.at(-1).name).toBe('GET /');
    });
});
