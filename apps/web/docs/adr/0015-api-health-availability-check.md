# 0015: Explicit API health availability check

## Context

The portal displays a connectivity notice when the browser is online but live API data is unavailable. It previously probed the API origin root, coupling the check to a human-facing endpoint and making the browser’s intent ambiguous.

## Decision

Probe `GET /api/health` through the configured `VITE_API_URL` instead. Each probe uses `cache: "no-store"` and a five-second abort timeout. A successful HTTP response marks the API available; failures leave the existing non-blocking unavailable notice in place.

## Consequences

The browser checks a purpose-built liveness contract without depending on an API index page. The check never sends credentials or caches the response, and it remains separate from authenticated data requests and server-side authorization.
