# ADR 0002: Utilities Documentation Baseline

## Status

Accepted

## Context

`@medqueue/utils` is consumed across workspace boundaries, so its public exports and runtime limitations need a compact, package-local source of truth.

## Decision

Maintain the utilities documentation as a three-part set:

- `README.md` explains the public package surface, import pattern, and build command.
- `AGENTS.md` defines rules for reusable helpers, public exports, and browser versus Node runtime boundaries.
- `docs/adr/` records durable package-contract decisions.

Node-dependent helpers remain server-only and documentation must make that constraint visible to consumers.

## Verification

Review the linked files for export and build accuracy. Run `pnpm --filter @medqueue/utils build` when a public utility implementation change accompanies documentation updates.
