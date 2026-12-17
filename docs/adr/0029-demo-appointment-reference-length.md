# ADR 0029: Bound Demo Appointment References To The Schema Limit

## Status

Accepted

## Decision

Demo appointment references use the 10-character `APPT` plus six-digit-sequence format, matching the `appointments.reference_code` column limit. This preserves the appointment seed's idempotent marker behavior.

## Verification

Run the local API seed and confirm the demo appointment stage completes.
