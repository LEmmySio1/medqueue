# ADR 0090: Use a shared labeled control to refresh portal lists

**Status:** Accepted

## Context

Administrator and root users need to re-check live list data without changing filters, pages, or the browser view.

## Decision

Use `RefreshListButton` beside portal list filters and actions. It pairs a conventional circular-arrow icon with fixed visible Refresh text, has an accessible "Refresh list" name and tooltip, and is disabled with reduced-motion-safe icon rotation while loading.

## Consequences

Manual refreshes reuse the list's scoped request path and preserve list state. They do not widen authorization or trigger a browser reload.
