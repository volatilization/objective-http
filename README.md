# objective-http

Proxy objects for creating an HTTP server.

## Features

- Build an HTTP server from plain objects (`server`, `endpoint`, `request`, `response`)
- Streaming and buffered request/response types, composed without classes
- Path parameters (`:name`)
- Extendable error responses with status mapping
- Small client wrapper around `fetch`
- Bun support — a `Bun.serve`-backed server, reusing the same composition

## Documentation

- [Server](https://github.com/volatilization/objective-http/blob/master/docs/server.md) — server setup, endpoints, requests, responses, and error handling
- [Client](https://github.com/volatilization/objective-http/blob/master/docs/client.md) — client requests and responses
- [Bun](https://github.com/volatilization/objective-http/blob/master/docs/bun.md) — the `Bun.serve` server
- [Benchmark](https://github.com/volatilization/objective-http/blob/master/docs/benchmark.md) — Node vs Bun load benchmark

## License

[ISC](LICENSE)
