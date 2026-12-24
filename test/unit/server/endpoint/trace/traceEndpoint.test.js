import { describe, it, expect } from 'bun:test';

import serverTree from '../../../../../src/js/server/index.js';

const {
    endpoint: {
        endpoint,
        trace: { traceEndpoint },
    },
    request: { request },
    response: { response },
} = serverTree;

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
    extract(carrier) {
        return { traceparent: carrier.get?.('traceparent') ?? null };
    },

    inject(carrier) {
        return carrier;
    },
};

function composeTracedEndpoint({ implementation, stream }) {
    const tracer = createFakeTracer();

    const myEndpoint = {
        ...endpoint,
        implementation,
        request: { ...request, stream, pathParams: {} },
        response,
    };

    const traced = {
        ...myEndpoint,
        ...traceEndpoint,
        origin: myEndpoint,
        tracer,
        propagator,
    };

    return { traced, tracer };
}

const implementation = {
    route: { method: 'GET', path: '/test' },

    async handle() {
        return { status: 200, headers: {}, body: 'ok' };
    },
};

const stream = new Request('http://127.0.0.1:8100/test?x=1');

describe('traceEndpoint', () => {
    it('creates a server span named after the route and ends it', async () => {
        const { traced, tracer } = composeTracedEndpoint({
            implementation,
            stream,
        });

        const sent = await traced.handle();
        const body = await sent.text();

        expect(body).toBe('ok');

        const span = tracer.spans.at(-1);

        expect(span.name).toBe('GET /test');
        expect(span.options.kind).toBe(1);
        expect(span.attributes['http.request.method']).toBe('GET');
        expect(span.attributes['http.route']).toBe('/test');
        expect(span.attributes['url.full']).toBe(
            'http://127.0.0.1:8100/test?x=1',
        );
        expect(span.attributes['http.response.status_code']).toBe(200);
        expect(span.ended).toBe(true);
        expect(span.status).toBeUndefined();
    });

    it('extracts the parent context from request headers', async () => {
        const { traced, tracer } = composeTracedEndpoint({
            implementation,
            stream,
        });

        await traced.handle();

        const span = tracer.spans.at(-1);

        expect(span.traceContext).toEqual({ traceparent: null });
    });

    it('records the exception and sets the error status', async () => {
        const failure = new Error('handler failed');
        const failingImplementation = {
            route: { method: 'POST', path: '/fail' },

            async handle() {
                throw failure;
            },
        };
        const { traced, tracer } = composeTracedEndpoint({
            implementation: failingImplementation,
            stream: new Request('http://127.0.0.1:8100/fail'),
        });

        const error = await traced.handle().then(
            () => null,
            (e) => e,
        );

        expect(error.message).toBe('handler failed');

        const span = tracer.spans.at(-1);

        expect(span.name).toBe('POST /fail');
        expect(span.exceptions).toContain(failure);
        expect(span.status.code).toBe(2);
        expect(span.status.message).toBe('handler failed');
        expect(span.ended).toBe(true);
    });
});
