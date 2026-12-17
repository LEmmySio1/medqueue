# ADR 0001: Shared Utility Contracts

## Status

Accepted

## Decision

Shared helpers and types remain environment-neutral unless explicitly marked server-only. Consumers import public contracts from `@medqueue/utils`, and public export changes require a package build and documentation update.

## Verification

Run `pnpm --filter @medqueue/utils build` after public export changes.
