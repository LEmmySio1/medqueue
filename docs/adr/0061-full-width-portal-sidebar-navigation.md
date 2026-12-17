# ADR 0061: Full-width portal sidebar navigation

## Context

The administrator and root portal sidebars use a fixed navigation column. Their primary navigation needs a consistent full-width target while preserving a visible gutter between each link and the sidebar boundary.

## Decision

Make the primary navigation container and each administrator/root destination link explicitly full width. Add a shared one-unit inner horizontal gutter and increase the space between navigation rows slightly. Retain the existing responsive drawer, collapse behavior, icon labels, routes, and authorization rules.

## Consequences

The active and hover surfaces now use the available sidebar width consistently without appearing flush against its edge. This is a presentation-only change: facility selection, root isolation, authorization, API contracts, and patient-data access remain unchanged. Verify expanded and collapsed desktop sidebars plus the mobile drawer in both portals, then run the web build and formatting check.
