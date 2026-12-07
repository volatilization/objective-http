# Server

The `server` object represents a `node:http` server built from proxy objects.

- `endpoint` — an `endpoints` object holding all endpoints of your application
- `options` — `node:http` options passed to `server.listen()` when the server starts
- `errorResponse` — object used for error handling (maps errors to statuses)
- `http` — the `node:http` module

## Streaming vs buffered

Every `request`/`response` comes in two flavors:

- **streaming** (the base `request`/`response`) — the body is a `node:stream.Readable`,
  nothing is buffered;
- **buffer** — the body is collected into a `Buffer`, optionally parsed as JSON.

An endpoint is `{ ...endpoint, request, response, implementation }`, where the
`implementation` has a `route` (`{ method, path }`) and a `handle` method.

## `myServer` example

```javascript
const http = require('node:http');

const {
    server,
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
} = require('objective-http').server;

const myServer = {
    ...server,
    endpoint: myEndpoints,
    errorResponse: myErrorResponse,
    options: { port: 8080 },
    http,
};

await myServer.start();
await myServer.stop();
```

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

The `handle` method receives `{ headers, query, pathParams, body }`. For a buffered
request `body` is a `Buffer`, for a streaming request it is a `Readable`.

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

Routes support `:name` segments and a `**` wildcard. Matched values are passed as
`pathParams`:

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

The base `request`/`response` are streaming: the body is never buffered, it is read
and written as a `Readable`.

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

            const { Readable } = require('node:stream');
            return {
                status: 200,
                body: Readable.from([`received ${size} bytes`]),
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

The server sends any error thrown during request handling (including unmatched
routes) through `errorResponse`.
