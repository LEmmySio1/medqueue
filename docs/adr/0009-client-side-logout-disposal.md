# ADR 0009: Always dispose dashboard session state on logout

**Status:** Accepted

## Context

Dashboard logout is a client-side JWT disposal operation. Waiting for an API confirmation before clearing browser state can leave an unusable but active local session when the network request fails.

## Decision

The dashboard attempts the authenticated logout confirmation request, but clears `medqueue_dashboard_session` and `medqueue_active_facility` in a `finally` block regardless of its outcome. It then performs a browser-level redirect to the sign-in route.

## Consequences

Users can always leave a failed or expired session. This does not revoke an already issued JWT server-side; it removes the browser's ability to present it.
