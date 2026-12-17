# ADR 0052: Public generated initials avatars

## Status

Accepted

## Context

The application needs a dependable avatar fallback without an external image service. Existing avatar routes serve private uploaded images and must remain authenticated and authorization-checked.

## Decision

Expose `GET /api/avatars/initials?seed=...` as a separate public endpoint. It validates a short seed, derives at most two initials, and returns a deterministic inline SVG. It does not read a user account, access private image storage, or accept an uploaded file.

## Consequences

Clients can use an API-hosted initials fallback while private avatar protections remain unchanged. The response is `no-store` because a seed can be a personal name; callers must not place sensitive values in the query string.

## Verification

Unit tests cover seed validation, initials derivation, and SVG markup safety. The API TypeScript build and focused test pass.
