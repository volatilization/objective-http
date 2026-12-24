# Server

The `server` object represents a Bun server built from proxy objects and backed
by [`Bun.serve`](https://bun.com/docs/api/route).

- `endpoint` — an `endpoints` object holding all endpoints of your application;
  it compiles them into `Bun.serve` `routes`, so matching, `:param` precedence
  and percent-decoding are done by Bun
- `options` — options passed to `Bun.serve()` when the server starts
- `errorResponse` — object used for error handling (maps errors to statuses)

## Streaming vs buffered

Every `request`/`response` comes in two flavors:

- **streaming** (the base `request`/`response`) — the body is a web
  `ReadableStream` / any web-streamable value, nothing is buffered;
- **buffer** — the body is collected into a `Buffer`, optionally parsed as JSON.

An endpoint is `{ ...endpoint, request, response, implementation }`, where the
`implementation` has a `route` (`{ method, path }`) and a `handle` method.

## `myServer` example

```javascript
import { server } from 'objective-http';

const {
    endpoint: { endpoint, endpoints },
    request: {
        request,
        buffer: { bufferRequest, jsonBufferRequest },
    },
    response: {
        response,
        buffer: {
            bufferResponse,
            jsonBufferResponse,
            plainBufferResponse,
            errorBufferResponse,
        },
    },
} = server;

const myServer = {
    ...server,
    endpoint: myEndpoints,
    errorResponse: myErrorResponse,
    options: { port: 8080 },
};

await myServer.start();
await myServer.stop();
```

## Multiple server instances

The `servers` object starts several instances of the same server on one port.
Bun's `reusePort` (`SO_REUSEPORT`) is enabled on every instance, so the kernel
load-balances incoming connections across them — this is the way to use
multiple cores, since each `Bun.serve` instance runs its JavaScript handlers
on a single thread.

The number of instances comes from `threads` or `options.threads`:

```javascript
import { server } from 'objective-http';

const { servers } = server;

const myServers = {
    ...servers,
    origin: myServer,
    threads: 4,
};

await myServers.start();
await myServers.stop();
```

`start()` starts the instances sequentially and resolves with a `servers`
object whose `instance` holds every started server. If an instance fails to
initialize, the already started ones are stopped and `start()` rejects with a
`SERVERS_INIT_FAIL` error (the original error is kept in `cause.error`).
`stop()` stops all started instances and rejects with `SERVERS_SHUTDOWN_FAIL`
if a shutdown fails.

`options` are passed to `Bun.serve()` untouched, so any extra option
(`hostname`, TLS, etc.) applies to every instance — only `reusePort: true` is
added by `servers`.

## `myEndpoints` example

```javascript
const myBufferRequest = { ...bufferRequest, origin: request };
const myJsonRequest = {
    ...jsonBufferRequest,
    origin: myBufferRequest,
};
const myBufferResponse = { ...bufferResponse, origin: response };
const myPlainResponse = { ...plainBufferResponse, origin: myBufferResponse };
const myJsonResponse = { ...jsonBufferResponse, origin: myBufferResponse };

const myEndpoints = {
    ...endpoints,
    origin: endpoint,
    request: request,
    response: response,
    all: [
        {
            ...endpoint,
            request: myBufferRequest,
            response: myPlainResponse,
            implementation: myChunkEndpoint,
        },
        {
            ...endpoint,
            request: myJsonRequest,
            response: myJsonResponse,
            implementation: myJsonEndpoint,
        },
    ],
};
```

## `myEndpoint` example

The `handle` method receives `{ headers, query, pathParams, body }`. For a
buffered request `body` is a `Buffer`, for a streaming request it is a
`ReadableStream`. `headers` is a `Headers` instance and `query` is a plain
object.

```javascript
const myChunkEndpoint = {
    route: {
        method: 'GET',
        path: '/test',
    },

    async handle({ query, headers, body }) {
        const processResult = await someProcess();

        return {
            status: 200,
            body: processResult.toString(),
        };
    },
};
```

## Path parameters

Routes support `:name` segments. Bun matches static routes over parameter
routes, and percent-decodes matched values:

```javascript
const myUserEndpoint = {
    route: {
        method: 'GET',
        path: '/users/:id/posts/:postId',
    },

    async handle({ pathParams }) {
        return {
            status: 200,
            body: `user ${pathParams.id} post ${pathParams.postId}`,
        };
    },
};
```

## Streaming endpoint

The base `request`/`response` are streaming: the body is never buffered, it is
read as a `ReadableStream` and written as any web-streamable value (a
`ReadableStream`, an async iterable, a `BunFile`, etc.).

```javascript
const myStreamEndpoint = {
    ...endpoint,
    request: request,
    response: response,
    implementation: {
        route: { method: 'POST', path: '/stream' },
        async handle({ body }) {
            let size = 0;
            for await (const chunk of body) {
                size += chunk.length;
            }

            return {
                status: 200,
                body: (async function* () {
                    yield `received ${size} bytes`;
                })(),
            };
        },
    },
};
```

## `myErrorResponse` example

```javascript
const myErrorResponse = {
    ...errorBufferResponse,
    origin: { ...bufferResponse, origin: response },
    errorMap: (error) => {
        if (error.cause?.code === 'ENDPOINT_NOT_IMPLEMENTED') {
            return 501;
        }

        if (error.cause?.code === 'INVALID_REQUEST') {
            return 400;
        }

        return 500;
    },
};
```

The server sends any error thrown during request handling through
`errorResponse`. Requests no route matched (`Bun.serve`'s `fetch` fallback)
are sent through it with a `ENDPOINT_NOT_IMPLEMENTED` error.

## Tracing example

The `traceEndpoint` mixin wraps `handle()` with a span. It is
OpenTelemetry-agnostic: the tracer and propagator are plain data fields with
a small contract — `tracer.startSpan(name, options, traceContext)` returns a
span with `setAttributes`, `setStatus`, `recordException` and `end`;
`propagator.extract(headers)` returns the parent context from the request
headers. Numeric span kind and status constants follow the OpenTelemetry
conventions, so an adapter over `@opentelemetry/api` passes its own enums
straight through.

```javascript
import serverTree from 'objective-http';
import serverTraceTree from 'objective-http/src/js/server/trace/index.js';

const { endpoint } = serverTree;
const {
    endpoint: { traceEndpoint },
} = serverTraceTree;

const tracedEndpoint = {
    ...traceEndpoint,
    origin: endpoint,
    tracer: otelTracer,
    propagator: otelPropagator,
};
```

Every `handle()` call then produces one span named `<method> <route>` with
`http.request.method`, `http.route`, `url.full`, `server.address`,
`server.port` and `http.response.status_code` attributes. A handler error is
recorded on the span (`recordException`, status ERROR) and re-thrown, so it
still reaches `errorResponse` through `Bun.serve`'s error callback. Requests
no route matched never reach an endpoint and therefore produce no span.
