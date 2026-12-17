# ADR 0091: Portal appointment date filtering and page actions

## Status

Accepted

## Context

Administrator and root operators need a fast way to begin with the appointments scheduled on the current Philippine calendar date, then investigate an inclusive date range without downloading reports. Page headers also need a predictable separation between page context and controls.

## Decision

The administrator and root appointment workspaces begin on a first **Today's Appointments** tab. The facility workspace uses `GET /api/admin/appointments/today`, where the API derives the date using the `Asia/Manila` timezone. The general appointment endpoints validate `YYYY-MM-DD` bounds and reject inverted ranges before applying parameterized date predicates.

Root requests remain database-wide and never accept active-facility context. Administrator requests remain authorized through the active assigned facility. Root directory pages place search and optional header actions in the shared Page actions card immediately below the header.

## Consequences

Users can review current schedules and historical ranges without client-side filtering of paginated results. Date filtering remains server-authorized and does not expose records outside the existing portal scopes. New root directory views inherit the control-card layout through the shared header component.
