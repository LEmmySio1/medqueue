# ADR 0129: Appointment vital-recorder attribution

## Status

Accepted

## Context

Appointment vital signs are clinically useful only when authorized users can identify the nurse or staff member who recorded them. The existing one-row-per-appointment vitals record did not retain that actor, so appointment details could not present its recorder.

## Decision

Add a nullable `appointment_patient_vitals.user_id` foreign key to `users.id` with `ON DELETE SET NULL`. The vitals endpoint takes the authenticated user ID only from the server-side session when it creates a vital record. Later edits retain the original recorder, preserving the person who performed the intake rather than treating a correction as a new intake.

The migration is forward-only and additive. It leaves existing vital rows unassigned rather than guessing historical attribution, adds the foreign key as `NOT VALID`, and then validates it without blocking normal reads or writes for the table scan. Appointment-detail queries join the optional recorder identity and display a safe fallback for legacy or deleted-account rows.

## Consequences

New vital-sign records have an auditable recorder visible in patient, facility, and root appointment details. Historical records continue to work but show no named recorder until a new vital record is created. Operators must apply the database migration before deploying API code that writes or reads `appointment_patient_vitals.user_id`.
