# ADR 0090: Sort appointment registers by latest update

**Status:** Accepted

## Context

Patients, facility operators, and root users need the most recently changed appointments first, while each portal retains its existing authorization boundary.

## Decision

Every appointment register exposes accessible sortable column headers and an Updated column. The initial sort is `updated_at` descending. The patient endpoint returns only the authenticated patient's records in that order. Facility and root endpoints apply the same order before pagination; client-side header sorting affects the records shown on the current page.

## Consequences

Status changes, reschedules, cancellations, and new requests appear first by default without changing facility scoping, patient ownership, or root-only access. Verify default ordering, ascending and descending header sorting, pagination, and the existing role guards.
