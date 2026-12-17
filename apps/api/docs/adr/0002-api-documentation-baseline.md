# ADR 0002: API Documentation Baseline

## Status

Accepted

## Context

The API has security-sensitive authentication, authorization, database migration, and seed-data workflows. Contributors need a short local entry point without treating implementation files or generated database artifacts as the source of operational guidance.

## Decision

Maintain the API documentation as a three-part set:

- `README.md` explains setup, environment variables, commands, HTTP contracts, and local-only seed behavior.
- `AGENTS.md` gives contributors the source boundaries and non-negotiable security and validation constraints.
- `docs/adr/` records durable API decisions, including authorization and data-integrity behavior.

Documentation changes must not contain credentials, real patient data, access tokens, connection strings, or raw database errors.

## Verification

Review the linked files for command and route accuracy. Run `pnpm --filter @medqueue/api build` when an API implementation change accompanies documentation updates.
