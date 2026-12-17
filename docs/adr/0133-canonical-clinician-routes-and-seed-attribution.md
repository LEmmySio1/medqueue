# ADR 0133: Canonical clinician routes and seed attribution

## Status

Accepted

## Context

The root and facility portals used older directory route names that no longer matched the clinician terminology in the navigation. Retired staff and clinician accounts also needed controlled editing without presenting stale assignment counts. Demo data must reflect the same operational workflow as production: facilities start with the default template catalogue, and a confirmation or clinical intake is attributable to an active nurse or staff member at that facility.

## Decision

Use `/root/staffs`, `/root/clinicians`, and `/admin/clinicians` as the canonical directory routes, including navigation and browser-title mappings. Root's Users directory filters by role through the shared searchable dropdown. Inactive Staff, Doctor, and Nurse rows hide facility counts but retain Edit and Restore actions; root edit endpoints resolve retained records deliberately so these updates do not reactivate an account.

Facility creation inserts missing facility templates within its transaction, in addition to the migration trigger and idempotent reconciliation seed. Development, historical, and heavy-load appointment seeders select a nurse or staff user from an active same-facility assignment for confirmed workflow records and use that user as the vital-sign recorder.

## Consequences

The portal has consistent URLs, navigation, and titles. Root can correct inactive directory records while preserving their retired state. Template Manager has defaults as soon as a facility is created. Synthetic clinical records now retain valid, facility-scoped operational attribution and fail fast when a facility lacks the required staff context.
