# Server

The `server` object represents a `node:http` server built from proxy objects.

- `endpoint` — an `endpoints` object containing all endpoints of your application
- `options` — `node:http` options passed to `server.listen()` when the server starts
- `errorResponse` — object used for error handling; it can be extended. The default behavior responds with status 500
- `http` — the `node:http` module

An endpoint is defined by `request` and `response` types (usually of the same kind)
and an `implementation` with a `route` and a `handle` method.

## `myServer` example

```javascript
const http = require('node:http');

const {
    server,
    endpoint: {
        endpoint,
        many: { endpoints, routeMapEndpoints },
        chunk: { chunkEndpoint },
    },
    request: {
        serverRequest,
        chunk: { serverChunkRequest, serverJsonChunkRequest },
    },
    response: {
        serverResponse,
        chunk: {
            serverChunkResponse,
            serverJsonChunkResponse,
            error: { serverErrorResponse, serverStatusMapErrorResponse },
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
const myEndpoints = {
    ...routeMapEndpoints,
    origin: { ...endpoints, origin: endpoint },
    request: serverRequest,
    response: serverResponse,
    collection: [
        {
            ...chunkEndpoint,
            request: { ...serverChunkRequest, origin: serverRequest },
            response: { ...serverChunkResponse, origin: serverResponse },
            implementation: myChunkEndpoint,
        },
        {
            ...chunkEndpoint,
            request: {
                ...serverJsonChunkRequest,
                origin: { ...serverChunkRequest, origin: serverRequest },
            },
            response: {
                ...serverJsonChunkResponse,
                origin: { ...serverChunkResponse, origin: serverResponse },
            },
            implementation: myJsonEndpoint,
        },
    ],
}.init();
```

## `myEndpoint` example

```javascript
const myChunkEndpoint = {
    route: {
        method: 'GET',
        path: '/test',
    },

    async handle({ query, headers, body }) {
        try {
            const processResult = await someProcess();

            return {
                status: 200,
                body: processResult.toString(),
            };
        } catch (e) {
            return {
                status: 404,
                body: 'process did not find anything',
            };
        }
    },
};
```

It should be wrapped by `chunkEndpoint` with `serverChunkResponse` and `serverChunkRequest`.

## `myErrorResponse` example

```javascript
const myErrorResponse = {
    ...serverStatusMapErrorResponse,
    origin: {
        ...serverErrorResponse,
        origin: { ...serverChunkResponse, origin: serverResponse },
    },
    statusMap: {
        get(error) {
            if (error.cause?.code === 'ENDPOINT_NOT_IMPLEMENTED') {
                return 501;
            }

            if (error.cause?.code === 'INVALID_REQUEST') {
                return 400;
            }

            return 500;
        },
    },
};
```

The server sends any error thrown during request handling
(including unmatched routes) through `errorResponse`.
