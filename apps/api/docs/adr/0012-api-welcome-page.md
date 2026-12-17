# 0012: Restricted API root and public health check

## Context

The browser needs a stable, unauthenticated liveness check to distinguish an unavailable API from a lost network connection. The API root was publicly reachable and, during development, was changed toward serving a human-facing welcome page. A landing page is unnecessary attack surface and can imply that the root is a supported integration endpoint.

## Decision

Accept only requests whose path is `/api` or begins with `/api/`. End every other request with an empty 404 response before cookies or request bodies are parsed; CORS is also mounted only under `/api`. Expose only `GET /api/health` for unauthenticated liveness checks. It returns the minimal `{ "status": "ok" }` JSON payload with `Cache-Control: no-store`, performs no database check, and exposes no deployment, account, patient, or configuration information. The web portal calls this explicit endpoint with a short timeout and does not cache its result.

## Consequences

The API server no longer provides a discoverable page or content at arbitrary paths. Load balancers and browser availability checks have a dedicated, predictable endpoint that is independent of persistence health; database-dependent readiness remains an infrastructure concern outside this lightweight liveness contract.

Compose probes the public API liveness endpoint before starting the web service. Request parsing returns fixed client errors for malformed or oversized bodies, and session lookup failures follow the standard server error path.
