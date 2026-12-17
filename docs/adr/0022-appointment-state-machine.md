# ADR 0022: Enforce appointment lifecycle transitions

**Status:** Accepted

## Context

Appointments were filterable by status, but the operational workflow did not consistently prevent invalid transitions or expose a staff approval action for pending visits.

## Decision

The API enforces the lifecycle `pending → confirmed → ongoing → completed`. Facility doctors, staff, administrators, and root users can confirm or cancel pending appointments and can cancel confirmed appointments with a reason; only confirmed appointments can start, and only ongoing appointments can complete. Every transition requires an authorized facility assignment and preserves the appointment record.

The dashboard Pending tab exposes confirmation and cancellation actions to those roles. The cancellation dialog provides common clinic- and patient-initiated reasons that populate its editable reason field. Today's operational appointment query excludes pending and cancelled records, so only confirmed, ongoing, and completed visits appear.

## Consequences

Invalid state changes return a conflict response and do not mutate the appointment. The workflow is explicit for staff while preserving facility scoping and audit-friendly status history.
