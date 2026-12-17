# ADR 0051: Local development CORS origin

## Status

Accepted

## Context

The web development server defaults to `http://localhost:3710`, while the API defaults to port `3711`. The API accepts a configurable comma-separated `CORS_ORIGIN` allowlist, but its fallback must remain aligned with the web development origin so local browser preflight requests succeed.

## Decision

Use `http://localhost:3710` as the API's fallback CORS origin. The checked-in development examples pair that origin with API port `3711`. The Vite development server uses `strictPort` so it fails instead of silently moving to another port that may be the API origin. CORS middleware applies the configured allowlist in every runtime environment; deployments must set `CORS_ORIGIN` explicitly to their approved browser origins, including the production portal, and multiple origins remain comma-separated.

## Consequences

The documented default web and API processes interoperate without an extra local environment setting. Configured environments retain an explicit, least-privilege allowlist rather than reflecting arbitrary request origins.

## Verification

An `OPTIONS /api/auth/login` request with `Origin: http://localhost:3710` returns `204` with `Access-Control-Allow-Origin: http://localhost:3710`. `pnpm --filter @medqueue/api build` passes.
