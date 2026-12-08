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
