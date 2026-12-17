# ADR 0114: Build optional event-log date filters conditionally

## Context

The root Event Logs page sends an empty `to` query value when its end-date control is unused. The monitoring query previously passed that empty value into a PostgreSQL `::date` expression behind an `OR` condition. PostgreSQL validates the cast parameter before the boolean expression can avoid it, causing the request to fail with an invalid-date error.

## Decision

Build each Event Logs predicate only when its corresponding facility, cursor, start-date, or end-date value is valid. A blank optional date means that no date predicate is added. Preserve the existing exclusive next-day end-date comparison when an end date is supplied.

## Consequences

Root operators can use a start date without setting an end date, clear either date filter, and load additional pages without an invalid-date server error. The endpoint remains root-only, database-wide, and restricted to non-clinical audit data.
