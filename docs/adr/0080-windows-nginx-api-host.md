# ADR 0080: Expose the local production API through a separate Windows Nginx host

## Status

Accepted

## Context

MedQueue Flow's Express API runs as a separate Node process on the locally configured loopback port 5000. Operational debugging and approved non-browser clients need a stable local API hostname without exposing the Node port directly. Nginx owns port 80 for the portal after the stock IIS Default Web Site is stopped. Swagger is intentionally disabled in production and must not become reachable simply because an API environment is misconfigured.

## Decision

Nginx serves `api.medqueue.local` on port 8080 and proxies all application requests to `127.0.0.1:5000`. It forwards the client address, original host and port, forwarding chain, and protocol so the API can safely enable its trusted-proxy setting. The proxy accepts requests up to 6 MB, allowing the API's validated 5 MB uploads with multipart overhead, and grants report generation an appropriate 120-second upstream read and send timeout. Express is the sole CORS policy owner: it reflects only the configured credentialed `CORS_ORIGIN` allowlist and handles preflights. Nginx must not add CORS headers or return preflight responses, because duplicating Express headers produces invalid multi-value `Access-Control-Allow-Origin` responses. The API never uses a wildcard CORS origin because the portal's refresh flow uses credentials. Authorization, Content-Type, and `Last-Event-ID` remain allowed request headers; the last supports bounded realtime-event replay after a stream reconnects.

The virtual host returns 404 for `/api-docs` and `/api-docs/*` before proxying, denies hidden paths, and sends an anti-indexing response header. It does not run PHP or expose the API's upload directories as static paths. Nginx remains a reverse proxy only; Node, PostgreSQL, and the appointment-expiry worker remain separately supervised processes.

## Consequences

The API is reachable at `http://api.medqueue.local:8080` only when its Node process is listening on port 5000. The production browser portal calls `https://api-medqueue.napps.fyi/api`, so the API deployment must explicitly allow `https://medqueue.napps.fyi` in `CORS_ORIGIN`. The deployment must set `NODE_ENV=production`, `TRUST_PROXY=true`, and `SWAGGER_ENABLED=false`. Cloudflare Tunnel provides the public HTTPS endpoint while Nginx continues to receive the local origin host.
