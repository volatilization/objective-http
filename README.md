# objective-http

Proxy objects for creating an HTTP server on [Bun](https://bun.com).

## Features

- Build an HTTP server from plain objects (`server`, `endpoint`, `request`, `response`)
- Backed by `Bun.serve` — routing, `:param` matching and percent-decoding are done by Bun
- Streaming and buffered request/response types, composed without classes
- Path parameters (`:name`)
- Extendable error responses with status mapping
- Small client wrapper around `fetch`

## Documentation

- [Server](https://github.com/volatilization/objective-http/blob/master/docs/server.md) — server setup, endpoints, requests, responses, and error handling
- [Client](https://github.com/volatilization/objective-http/blob/master/docs/client.md) — client requests and responses
- [Benchmark](https://github.com/volatilization/objective-http/blob/master/docs/benchmark.md) — load benchmark of the `Bun.serve` server

## License

[ISC](LICENSE)
