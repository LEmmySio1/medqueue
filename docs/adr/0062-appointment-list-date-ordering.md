# ADR 0062: Appointment List Date Ordering

**Status:** Accepted

## Decision

Administrator facility appointment lists and the database-wide root appointment list default to descending appointment date order. Rows sharing a date are ordered by descending appointment time, with the appointment ID as a deterministic final tie-breaker; missing times sort after scheduled times.

The root portal initializes its sortable table on the Appointment Date column so the displayed sort indicator matches the API's paginated order.

## Consequences

The latest scheduled appointments appear first across both privileged portals, and pagination no longer combines a date-ordered API page with an ID-ordered client presentation. Authorization, filters, and appointment lifecycle behavior are unchanged.

## Verification

Run `pnpm --filter @medqueue/api build` and `pnpm --filter @medqueue/web build`.
