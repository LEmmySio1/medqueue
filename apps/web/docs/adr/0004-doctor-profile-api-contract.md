# ADR 0004: Preserve Doctor Display Names In The Web API Contract

## Status

Accepted

## Decision

The web application continues to render doctor name fields supplied by API responses. It does not depend on the physical `doctors` table or duplicate name columns; the API resolves identity from the linked person profile.

## Verification

Run `pnpm --filter @medqueue/web build` after doctor-facing API contract changes.
