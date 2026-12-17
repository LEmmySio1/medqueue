# ADR 0110: Root-managed operational portal visual controls

**Status:** Accepted

## Context

Root operators need a deployment-wide way to simplify administrator and root portal presentation without changing public or patient experiences. They also need to disable optional account-level theme switching consistently, rather than hiding only the top-bar control.

## Decision

Add the root-only **Visuals** tool at `/root/tools/visuals`. It persists three validated booleans in the deployment-owned `PORTAL_VISUALS_PATH` JSON volume: whether administrator page headers are shown, whether root page headers are shown, and whether theme switching is available. The browser sends that boolean object through the shared API helper, which serializes it once; the API exposes the resolved read-only value only to root and administrator sessions, while only root can write it. When either portal’s headers are hidden, page action controls remain in the document and visible, while Dashboard and Search retain their title bands for orientation. An attached page-action bar becomes a standalone rounded compact toolbar when its title band is hidden, retaining its attachment offset so the missing title band does not leave extra vertical space. If the pending-appointments alert is present, its following action toolbar receives a single 1.5rem top margin while the alert keeps its separation from announcement alerts. Disabling theme switching removes both the administrator/root top-bar switch and the appearance card from their Account Settings, while public and patient portals continue to use their existing theme behavior.

The Visuals workspace groups every setting into an accessible, labeled switch row with its affected portal scope and shows whether persistent deployment storage is configured. Switch styling derives directly from the current draft boolean so the visual state always matches the pending value. This presentation change preserves the same three booleans, save endpoint, and authorization boundary.

Announcement category tabs and their controls share a seamless announcements toolbar row, rather than the generic page-action control surface or a separate card. Tabs remain on the left; the create action is vertically centered on the right for administrators, while root’s facility filter and create action share that right-side control group at the same control height. The toolbar remains horizontally scrollable for tabs and wraps controls on constrained screens.

## Consequences

The controls are deployment-wide and require `PORTAL_VISUALS_PATH` for durable saves. After a root save, all mounted visual consumers in that portal session synchronize immediately; later or separate sessions read the saved API value when they mount. The client reloads these settings only when the stable session token changes, so an in-progress checkbox edit is not overwritten by a render-time session-object refresh. No patient data, account preference, facility context, or visual-config path is sent to browsers. Root users can manage the setting without introducing facility context into root routes.
