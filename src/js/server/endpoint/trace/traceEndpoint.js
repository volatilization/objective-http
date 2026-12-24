// OpenTelemetry-agnostic tracing mixin for endpoint. The tracer and
// propagator are plain data fields injected at composition time, so the core
// tree never depends on an OpenTelemetry implementation:
//
// - tracer.startSpan(name, options, traceContext) -> span, where a span has
//   setAttributes, setStatus, recordException and end;
// - propagator.extract(carrier) -> traceContext — the carrier is the request
//   headers (a Headers-like object with get);
// - propagator.inject(carrier) -> carrier — see the client traceRequest.
//
// Numeric constants follow the OpenTelemetry conventions (SpanKind.SERVER,
// SpanStatusCode.ERROR), so an adapter over @opentelemetry/api can pass its
// own enums straight through.

const SPAN_KIND_SERVER = 1;
const SPAN_STATUS_ERROR = 2;

export default {
    getTracer() {
        return this.tracer;
    },

    getPropagator() {
        return this.propagator;
    },

    async handle() {
        const route = this.getRoute();
        const url = this.getRequest().getUrl();
        const traceContext = this.getPropagator().extract(
            this.getRequest().getHeaders(),
        );

        const span = this.getTracer().startSpan(
            `${route.method} ${route.path}`,
            {
                kind: SPAN_KIND_SERVER,
                attributes: {
                    'http.request.method': route.method,
                    'http.route': route.path,
                    'url.full': url.href,
                    'server.address': url.hostname,
                    'server.port': url.port ? Number(url.port) : undefined,
                },
            },
            traceContext,
        );

        try {
            const sent = await this.getOrigin().handle();

            span.setAttributes({
                'http.response.status_code': sent.status,
            });

            span.end();

            return sent;
        } catch (error) {
            span.recordException(error);
            span.setStatus({
                code: SPAN_STATUS_ERROR,
                message: error.message,
            });
            span.end();

            throw error;
        }
    },
};
