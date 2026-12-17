# ADR 0135: Manage `updated_at` timestamps in PostgreSQL

## Status

Accepted

## Context

MedQueue Flow writes through controllers, services, seeds, background workers, and occasionally direct parameterized SQL. Maintaining `updated_at` in each individual query is error-prone and leaves records with nullable or omitted defaults inconsistent at insertion time.

## Decision

PostgreSQL owns the `updated_at` invariant. Migration `20261021110000_updated_at_triggers` creates `public.set_row_updated_at()` and attaches a `BEFORE INSERT OR UPDATE` trigger to every current public base table with an `updated_at` column. The trigger assigns `CURRENT_TIMESTAMP` on both creation and every update, overriding caller-supplied timestamps.

Any later migration that introduces an `updated_at` column must attach the same trigger in that migration. Application code may continue to set `updated_at = now()` explicitly, but correctness no longer depends on it.

## Consequences

All existing timestamped tables, including appointments, users, and person, receive an authoritative write timestamp for inserts and updates regardless of their API entry point. Writes that intentionally preserve an imported historical timestamp require a deliberately separate import path rather than bypassing the normal application trigger.
