# ADR 0069: Portal query indexes and vitals upsert

## Status

Accepted

## Context

Portal views repeatedly filter appointments by facility, patient, assigned doctor, active status, and calendar order. The expiry worker selects a narrow date-and-status subset. Facility membership, active roles, schedules, account lookup, and managed-file listings also form common authorization and listing paths. PostgreSQL does not automatically index foreign keys or these application-specific predicates.

Vitals were saved by first reading a record and then choosing an insert or update. Concurrent requests could both observe no record and create duplicate vitals for the same appointment.

## Decision

Add B-tree indexes that match equality columns before date/order columns, and use partial indexes where API queries consistently exclude soft-deleted rows or require active rows. Preserve the existing general appointment indexes for broader historical access. Add unique indexes for appointment vitals, user email, linked person, and doctor user identity after confirming current data contains no duplicates.

Save vitals with PostgreSQL `INSERT ... ON CONFLICT DO UPDATE` through Drizzle, targeting the appointment-vitals unique key. This preserves the endpoint contract while making a single vital record per appointment atomic.

## Consequences

Portal history, queues, expiry selection, and authorization/listing lookups avoid scanning unrelated rows as the database grows. New indexes consume storage and add write maintenance, so future index changes require query-plan and usage-statistics review. Deployments must apply the migration before API code that relies on the vitals conflict target.

## Attending doctor entry

The attending doctor can record or correct vital signs during an ongoing consultation at an active assigned facility. The doctor-only API route reuses the intake upsert and locks the appointment while checking eligibility and saving. Corrections preserve the original recorder. The consultation uses the shared intake dialog and applies the returned values without reloading draft notes.
