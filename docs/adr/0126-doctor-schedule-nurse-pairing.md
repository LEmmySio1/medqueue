# ADR 0126: Doctor schedule nurse pairing

## Context

Facilities need to identify the nurse supporting each doctor session without changing appointment ownership or allowing a nurse to be selected outside the facility where the session occurs.

## Decision

`doctor_schedules` records an optional `paired_nurse_user_id` that references `users` and is indexed with the facility and date. Existing schedules remain unpaired. The facility schedule API returns the optional nurse identity and validates a selected nurse at creation time: the user must be active, have an active nurse role, and hold an active assignment at the selected facility. The administrator schedule form uses the shared searchable dropdown and explicitly offers an unpaired option. Facility and root schedule details show the selected nurse or `Unpaired`; root remains read-only and never derives a facility from active-facility context.

## Consequences

One nurse can support overlapping sessions; this release does not treat overlap as a conflict. Appointment ownership and authorization remain doctor-based. Existing and newly unpaired sessions are valid, and follow-up work can add schedule editing, workload indicators, appointment care-team display, and operational reassignment workflows without changing the stored relationship.
