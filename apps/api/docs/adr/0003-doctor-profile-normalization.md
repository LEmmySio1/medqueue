# ADR 0003: Normalize Doctor Identity Through Person Profiles

## Status

Accepted

## Context

The `doctors` table no longer contains duplicate first, middle, or last name columns. Doctor accounts already link to `users`, which in turn own the canonical `person` profile.

## Decision

Keep `doctors` limited to doctor-specific data: its user relationship, specialization, active state, and audit timestamps. API workflows that need a doctor's display name join `doctors.user_id` to `users.person_id` and select from `person`.

Appointment, availability, and directory responses preserve their existing doctor name fields so browser consumers do not need to understand the physical schema change.

## Verification

Run `pnpm --filter @medqueue/api build` and exercise doctor directory, availability, appointment list, and appointment-detail endpoints with a development database.
