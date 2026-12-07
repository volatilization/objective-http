# Client

Simple wrapper for `node:http` requests.
`options` are passed into `http.request(options, ...)`.

The base `request`/`response` are streaming: a request body can be a `Readable`,
and a response body is exposed as a `Readable` without buffering. The `buffer`
variants buffer the body (and parse JSON).

## Example

```javascript
const http = require('node:http');

const {
    request: {
        request,
        buffer: { bufferRequest, jsonBufferRequest },
    },
    response: {
        response,
        buffer: { bufferResponse, jsonBufferResponse },
    },
} = require('objective-http').client;

const myBufferResponse = { ...bufferResponse, origin: response };
const myJsonResponse = { ...jsonBufferResponse, origin: myBufferResponse };

const myBufferRequest = {
    ...bufferRequest,
    origin: request,
    response: myBufferResponse,
    http,
};

const myJsonRequest = {
    ...jsonBufferRequest,
    origin: myBufferRequest,
    response: myJsonResponse,
    http,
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
