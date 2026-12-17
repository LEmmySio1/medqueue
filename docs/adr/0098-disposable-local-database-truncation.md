# ADR 0098: Provide an explicit disposable database truncation command

**Status:** Accepted

## Context

Local development occasionally needs a completely fresh PostgreSQL database, including removal of Drizzle migration metadata. Performing that reset manually is easy to misapply and leaves the required migration recovery step undocumented.

## Decision

The API package exposes `pnpm --filter @medqueue/api db:truncate`. It drops the `drizzle` schema and the `public` schema with cascading cleanup, then recreates `public`. The command reports only a safe outcome message, always closes its database pool, and does not run migrations or seed data automatically.

The command is limited to approved disposable local databases. After it succeeds, operators must run `db:migrate` before starting the API and may run `db:seed` only for development fixtures.

## Consequences

The command permanently removes all application data and migration history in its target database. It must never be run against production, backups, or any database containing patient data. Its explicit follow-up steps preserve a reviewed, visible recovery sequence.
