# ADR 0101: Standardize administrator and root page control bars

**Status:** Accepted

## Context

Administrator and root workspaces presented page searches, filters, and actions in inconsistent positions. Search inputs sometimes carried redundant visible labels despite clear placeholder text, making page entry points visually noisy and harder to scan.

## Decision

Use the shared `PageActions` component as the administrator and root page-control bar. It supports an optional left-aligned `search` slot and a right-aligned controls slot, and renders nothing when both slots are empty. A bar immediately following a page header may use its `attached` treatment, creating a single header surface with a pale clinical control band. Direct search inputs use a descriptive placeholder, a non-interactive search icon, and visible focus treatment; filters use `SearchableDropdown`, and date controls use accessible names without visible labels. Filters and workflow actions remain visually grouped on the right.

## Consequences

Directory headers, clinician workspaces, appointment registers, facility lists, and member lists share the same responsive layout and fixed control height without changing routes, API calls, authorization, facility scope, or root's database-wide boundary. On narrow screens, the controls stack while retaining their accessible names and focus treatments.

The dedicated administrator and root Search pages are not header-control bars: their standalone query, category, and submit surface spans the available portal content width. The responsive controls still stack on narrow screens.

Action groups wrap when space is limited so searchable filter menus remain visible. The Visit Type menu opens upward when it cannot fit below its trigger. The control-bar height rules apply to the closed controls. Open menus retain their own search field, option spacing, and scrolling.
