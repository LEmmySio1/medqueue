# ADR 0084: Consolidated clinician directory header

## Context

The administrator and root Clinicians workspaces combined a workspace heading with separate Doctors and Nurses directory headers. Each directory also owned a search field, so switching tabs changed the visual entry point and duplicated page-level controls.

## Decision

Each Clinicians workspace owns one compact portal header with a single search textbox. Doctors and Nurses remain accessible tabs, but their directory views render only the authorized table, feedback, and pagination beneath that shared workspace control. The search value persists across a tab change and continues to use the existing facility-scoped administrator or root-only directory request.

## Consequences

The clinician directory has one clear entry point in both portals without changing role protection, facility scope, root data boundaries, or directory API contracts. Verify the shared search in both tabs and run the focused web lint and build checks.
