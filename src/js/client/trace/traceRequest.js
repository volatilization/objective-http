// OpenTelemetry-agnostic tracing mixin for the client request. The tracer
// and propagator are plain data fields injected at composition time:
//
// - tracer.startSpan(name, options, traceContext) -> span, where a span has
//   setAttributes, setStatus, recordException and end;
// - propagator.inject(carrier) -> carrier — the carrier is a plain object of
//   request headers; the implementation adds its propagation headers
//   (traceparent) and returns the carrier;
// - traceContext — optional data field of the request: the parent context,
//   usually the one extracted by the server traceEndpoint from the incoming
//   request, so the client span joins the ongoing trace.
//
// Numeric constants follow the OpenTelemetry conventions (SpanKind.CLIENT,
// SpanStatusCode.ERROR), so an adapter over @opentelemetry/api can pass its
// own enums straight through.

const SPAN_KIND_CLIENT = 3;
const SPAN_STATUS_ERROR = 2;

export default {
    getTracer() {
        return this.tracer;
    },

    getPropagator() {
        return this.propagator;
    },

    send() {
        const url = this.getUrl();
        const urlObject = new URL(url);
        const options = { ...this.getOptions() };
        const method = options.method ?? 'GET';

        const span = this.getTracer().startSpan(
            `${method} ${urlObject.pathname}`,
            {
                kind: SPAN_KIND_CLIENT,
                attributes: {
                    'http.request.method': method,
                    'url.full': url,
                    'server.address': urlObject.hostname,
                    'server.port': urlObject.port
                        ? Number(urlObject.port)
                        : undefined,
                },
            },
            this.traceContext,
        );

        const carrier =
            options.headers instanceof Headers
                ? Object.fromEntries(options.headers)
                : { ...options.headers };
        options.headers = this.getPropagator().inject(carrier);

        return fetch(url, { ...options, body: this.getBody() }).then(
            (stream) => {
                span.setAttributes({
                    'http.response.status_code': stream.status,
                });

                span.end();

                return { ...this.getResponse(), stream }.receive();
            },
            (e) => {
                span.recordException(e);
                span.setStatus({
                    code: SPAN_STATUS_ERROR,
                    message: e.message,
                });
                span.end();

                throw new Error('Client request error', {
                    cause: { error: e, code: 'REQUEST_ERROR' },
                });
            },
        );
    },
};
