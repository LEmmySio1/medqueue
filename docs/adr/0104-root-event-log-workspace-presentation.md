# ADR 0104: Align the root event-log workspace with portal records patterns

**Status:** Accepted

## Context

The root Event Logs route exposed its facility filter separately from a sparse table. It did not communicate loading, unavailable, or empty results states, which made a root-only monitoring workspace look and behave unlike the other dashboard records views.

## Decision

Use the shared attached `PageActions` control bar immediately below the Event Logs header. Its facility-ID text input uses the left `search` slot and a descriptive placeholder rather than a visible label; dropdown filters and actions continue to use the right slot. Present entries in a titled audit-trail surface with a horizontally scrollable table on narrow screens, clear row hierarchy, and an event count. Reuse shared loading, notice, and status controls. The facility filter accepts numeric IDs only and documents that an empty value covers every facility.

## Consequences

The interface is responsive, keyboard-accessible, and consistent with other root record workspaces. It preserves the existing `/api/root/event-logs` request, root-only authorization, database-wide scope, and the strict non-clinical logging boundary; no new data is collected or revealed.
