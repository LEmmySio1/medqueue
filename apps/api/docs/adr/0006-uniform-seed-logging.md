# ADR 0006: Use Uniform, Colour-Coded Seed Logging

## Status

Accepted

## Context

Seed stages previously wrote ad-hoc messages directly to the console. The mix of formats made it harder to distinguish an idempotent skip from a successful completion or a failure when running the local database seed.

## Decision

All seed-stage output uses `SeedLogger` and the `[seed] <stage>: <message>` format. Successful creation and completion messages are green; starts and warnings, including idempotent skips, are orange; sanitized failures are red. Failure messages retain only the safe stage, database code, constraint, and column metadata already exposed by the seed runner. They must never include credentials, tokens, SQL, connection strings, raw database errors, or seeded passwords.

## Verification

Run `pnpm --filter @medqueue/api db:seed` against a local development database. Confirm that each stage has consistent coloured output, existing seed markers report an orange skip, and the command succeeds without sensitive values in its output.
