# Bun

`src/js/bun` is a Bun-native flavor of the **server**, built on `Bun.serve`. It
keeps the object + spread composition of the `node:http` version, but replaces
the hand-written router and Node streams with Bun's own. The **client** is
shared between runtimes — it is built on `fetch`, which both Node and Bun
provide (see [client.md](client.md)).

Access it via `import { bun } from 'objective-http'` (or
`import { server, client } from 'objective-http/bun'`):

```javascript
import { bun } from 'objective-http';

const { server, client } = bun;
```

## Server

The server is backed by `Bun.serve`:

- `endpoint` — an `endpoints` object holding all endpoints of your application;
  it compiles them into `Bun.serve` `routes`, so matching, `:param` precedence
  and percent-decoding are done by Bun
- `options` — options passed to `Bun.serve()` when the server starts
- `errorResponse` — object used for error handling (maps errors to statuses)

There is no `http` property: the server is always backed by `Bun.serve`.

## Streaming vs buffered

Every `request`/`response` comes in two flavors:

- **streaming** (the base `request`/`response`) — the body is a web
  `ReadableStream` / any web-streamable value, nothing is buffered;
- **buffer** — the body is collected into a `Buffer`, optionally parsed as JSON.

An endpoint is `{ ...endpoint, request, response, implementation }`, where the
`implementation` has a `route` (`{ method, path }`) and a `handle` method.

## `myServer` example

```javascript
import { server } from 'objective-http/bun';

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

## `myEndpoints` example

Same composition as the `node:http` version:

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

The `handle` method receives `{ headers, query, pathParams, body }`, same as in
the `node:http` version. For a buffered request `body` is a `Buffer`, for a
streaming request it is a `ReadableStream`. `headers` is a `Headers` instance
and `query` is a plain object.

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

Identical to the `node:http` version:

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

## Client

The client is shared with the `node:http` flavor — `bun.client` re-exports the
same `fetch`-based client described in [client.md](client.md):

```javascript
import { client } from 'objective-http/bun';

// client.request / client.response — identical to (await import('objective-http')).client
```
