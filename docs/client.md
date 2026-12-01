# Client

Simple wrapper for `node:http` requests.
`options` are passed into `http.request(options, ...)`.

## Example

```javascript
const http = require('node:http');

const {
    request: {
        clientRequest,
        chunk: { clientChunkRequest, clientJsonChunkRequest },
    },
    response: {
        clientResponse,
        chunk: { clientChunkResponse, clientJsonChunkResponse },
    },
} = require('objective-http').client;

const myChunkResponse = { ...clientChunkResponse, origin: clientResponse };
const myJsonResponse = { ...clientJsonChunkResponse, origin: myChunkResponse };

const myChunkRequest = {
    ...clientChunkRequest,
    origin: clientRequest,
    response: myChunkResponse,
    http,
};

const myJsonRequest = {
    ...clientJsonChunkRequest,
    origin: myChunkRequest,
    response: myJsonResponse,
    http,
};

// GET

const response = await {
    ...myChunkRequest,
    url: 'http://example.com',
}.send();

response.getStatus();
response.getHeaders();
response.getBody();
response.ok();

// GET JSON

const jsonResponse = await {
    ...myJsonRequest,
    url: 'http://example.com/json?x=x0',
}.send();

jsonResponse.getBody(); // parsed JSON body

// POST JSON

const postResponse = await {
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
