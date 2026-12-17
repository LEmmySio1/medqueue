# ADR 0045: Seed Longitudinal Development Appointment History

## Status

Accepted

## Context

The root reporting and patient-history views need enough dated local data to exercise annual and multi-year filters. The original demo appointment seed only covers the current date through the end of 2026, while the small historical outcome seed provides too few records for representative longitudinal use.

## Decision

Add a separate, non-production historical appointment seed after the existing appointment and outcome stages. It creates exactly 7,000 completed, cancelled, pending, or confirmed appointments, distributed as evenly as possible across active facilities with a valid doctor assignment. Each record has a date randomly selected from 1 January 2020 through 31 December 2027 and a random appointment time from 09:00 through 17:00. Completed visits use an appointed or another assigned facility doctor as the attending doctor, specialization-aware notes, one matching outcome, and one prior same-day vital-sign record. Cancelled visits have empty notes, a cancellation reason, and a `cancelled_at` value one to fourteen days before the scheduled appointment. Pending and confirmed visits have no clinical artifacts. The seed writes bounded appointment, outcome, and vital batches within one transaction to avoid constructing an oversized ORM statement.

The seed uses `H20` plus a seven-digit sequence so its references remain within the ten-character database limit. Its independent marker means existing local demo databases receive the expanded history on their next `db:seed` run without modifying or duplicating the established `APPT` records.

## Consequences

The local database gains representative historical completed, cancelled, pending, and confirmed appointments, consultation outcomes, and vitals without weakening the requirement that every completed seeded appointment has an outcome. The stage remains idempotent, transaction-safe, development-only, and does not log patient data, credentials, SQL, or raw database errors.

## Verification

Run `pnpm api:seed` against a migrated local development database. Confirm the `Historical demo appointments` stage reports creation of 7,000 records on the first run and a safe skip on the second. Query the new `H20` records to verify their dates are within 2020–2027, completed records have one outcome and one prior same-day vital record, cancelled records have a reason and a cancellation timestamp before their appointment date, and pending or confirmed records have no outcomes or vitals.
