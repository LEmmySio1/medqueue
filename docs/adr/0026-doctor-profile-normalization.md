# ADR 0026: Normalize Doctor Identity Through Person Profiles

## Status

Accepted

## Decision

The `doctors` table stores only doctor-specific specialization, active state, and its account relationship. Doctor names are resolved from the linked `users` and `person` records. API responses preserve doctor name fields for the web application, so the browser remains decoupled from physical table columns.

## Consequences

API queries, seed workflows, and provisioning must not read or write doctor-table name columns. Database changes must retain the `doctors.user_id` and `users.person_id` relationship required by patient, appointment, availability, and facility-directory authorization flows.

## Verification

Run the API build and web build, then exercise doctor directory, availability, appointment list, and appointment-detail requests against a development database.
