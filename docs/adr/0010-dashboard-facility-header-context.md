# ADR 0010: Show stable facility context in the dashboard sidebar by role

**Status:** Accepted

## Context

Operational users need their current facility visible at all times, but the permitted facility scope differs by role.

## Decision

Render the facility control in the fixed dashboard sidebar below product identity and above main navigation. Root users can select any active facility; administrators and doctors can select only their active assignments. Staff and nurses see their assigned facility name without a selector. Patients do not see operational facility context.

Keep the most recently authorized facility response in browser-memory state keyed to the current JWT. When route guards remount the sidebar during in-app navigation, initialize from that snapshot and refresh it in the background. Emit `medqueue-facility-change` only when the resolved selected ID changes.

## Consequences

Facility context remains visible without expanding the sidebar or visually shifting the primary navigation during route changes. API facility responses enforce the role-specific source of facility choices rather than relying on browser filtering; the browser-memory snapshot is display continuity only and does not expand authorization. No API contract, migration, or deployment coordination is required.

## Verification

Run the web production build and project formatting check. In a signed-in operational session, move between sidebar destinations after the first facility response: the current facility and navigation positions must remain stable, and the destination should not receive a facility-change refresh when the selected ID is unchanged.
