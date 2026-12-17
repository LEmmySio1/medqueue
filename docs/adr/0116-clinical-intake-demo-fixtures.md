# ADR 0116: Seed current-day clinical-intake fixtures per facility

## Context

Clinical Intake lists only confirmed, ongoing, and completed appointments for the current local day. The demo appointment generator previously placed completed visits in the past and coupled its facility and status indexes, which could leave a facility without either an ongoing or completed Clinical Intake example despite those rows existing elsewhere in the demo database.

## Decision

Distribute patient appointment histories by facility independently from their status cycle. Seed completed first appointments on the current day and keep ongoing visits on the current day, so every active demo facility receives Clinical Intake examples. Both receive vital signs, and completed examples receive outcomes.

For already-seeded development databases, preserve the existing appointment records and add one ongoing and one completed current-day repair fixture per active facility. Each repair fixture has valid patient and doctor assignments, vitals, and an outcome for the completed visit. The repair uses its own `APPTI` reference prefix and runs only once.

## Consequences

Nurses and staff can immediately test clinical-intake views for every facility without truncating a development database. Fixture reruns remain idempotent and do not alter real or non-demo appointments.
