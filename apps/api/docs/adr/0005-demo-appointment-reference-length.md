# ADR 0005: Bound Demo Appointment References To The Schema Limit

## Status

Accepted

## Context

The `appointments.reference_code` column is limited to 10 characters. The demo seed previously generated a 12-character reference and failed with PostgreSQL error `22001` during appointment insertion.

## Decision

Demo appointments use the `APPT` prefix followed by a six-digit sequence. The resulting 10-character values remain stable for seed-marker detection and fit the schema limit.

## Verification

Run `pnpm --filter @medqueue/api db:seed` against a local development database and confirm the demo appointment stage completes.
