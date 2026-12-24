# Client

Small client wrapper around `fetch`. `options` are passed into
`fetch(url, options)`.

The base `request`/`response` are streaming: a request body can be any `fetch`
body type, and a response body is exposed as a `ReadableStream` without
buffering. The `buffer` variants buffer the body (and parse JSON).

## Example

```javascript
import { client } from 'objective-http';

const {
    request: {
        request,
        buffer: { bufferRequest, jsonBufferRequest },
    },
    response: {
        response,
        buffer: { bufferResponse, jsonBufferResponse },
    },
} = client;

const myBufferResponse = { ...bufferResponse, origin: response };
const myJsonResponse = { ...jsonBufferResponse, origin: myBufferResponse };

const myBufferRequest = {
    ...bufferRequest,
    origin: request,
    response: myBufferResponse,
};

const myJsonRequest = {
    ...jsonBufferRequest,
    origin: myBufferRequest,
    response: myJsonResponse,
};

// GET

const res = await {
    ...myBufferRequest,
    url: 'http://example.com',
}.send();

res.getStatus();
res.getHeaders();
res.getBody();
res.ok();

// GET JSON

const jsonRes = await {
    ...myJsonRequest,
    url: 'http://example.com/json?x=x0',
}.send();

jsonRes.getBody(); // parsed JSON body

// POST JSON

const postRes = await {
    ...myJsonRequest,
    url: 'http://example.com/json',
    options: {
        method: 'POST',
    },
    body: { foo: 'bar' },
}.send();
```

`send()` resolves with the response object.
`ok()` returns `true` for status codes in the 2xx range.

## Tracing example

The `traceRequest` mixin wraps `send()` with a span and injects propagation
headers. It is OpenTelemetry-agnostic: `tracer.startSpan(name, options,
traceContext)` returns a span with `setAttributes`, `setStatus`,
`recordException` and `end`; `propagator.inject(headers)` adds its
propagation headers (`traceparent`) to a plain object of request headers and
returns it. Pass the parent context extracted on the server via the
`traceContext` data field to join the ongoing trace.

```javascript
import clientTree from 'objective-http';
import clientTraceTree from 'objective-http/src/js/client/trace/index.js';

const {
    request: { traceRequest },
} = clientTraceTree;

const myTracedRequest = {
    ...traceRequest,
    tracer: otelTracer,
    propagator: otelPropagator,
    // optional: parent context from the server-side span
    traceContext,
};

const res = await {
    ...myTracedRequest,
    url: 'http://example.com/api',
    options: { method: 'POST' },
    body: { foo: 'bar' },
}.send();
```

The span is named `<method> <path>` with `http.request.method`, `url.full`,
`server.address`, `server.port` and `http.response.status_code` attributes.
A failed `fetch` is recorded on the span (status ERROR) and re-thrown as the
usual `REQUEST_ERROR`.
