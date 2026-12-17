# ADR 0063: Present doctor details as portal-scoped pages

**Status:** Accepted

## Context

Doctor directory rows need enough context to support operational work. The facility portal must not disclose activity from another facility, while the root portal needs network-wide oversight. A modal in the root doctor directory constrained the available space and did not match the facility doctor detail experience.

## Decision

Use dedicated detail routes for doctor directory entries. `/admin/doctors/:doctorId` continues to query the active authorized facility and shows only that facility's activity. `/root/doctors/:doctorId` uses a root-only endpoint, never accepts facility context, and presents the same page structure with network-wide activity and facility labels.

Both endpoints return the four activity metrics needed by the page: distinct attended patients, appointed appointments, attended appointments, and currently plotted schedules. Attended-patient results are searched and paginated by the API, ordered by the most recent appointment date. The facility endpoint always applies the selected authorized facility; the root endpoint applies only the selected doctor.

Date and time values on doctor detail pages use the shared Philippine display helpers. This avoids render failures when the API returns database clock values that already include seconds. Both pages use a calm medical-record presentation: a labeled provider header, professional identity fields, clinically named metric cards, and encounter-style patient and appointment registers. The record language changes only to indicate facility versus network scope; the underlying data and authorization boundaries do not change.

## Consequences

Administrators retain facility isolation, root users receive database-wide context, and both doctor directories use a consistent navigable detail-page experience. Keeping patient filtering and pagination in the API prevents a capped client-side list and preserves the portal scope. The root API route remains explicitly root-only.
