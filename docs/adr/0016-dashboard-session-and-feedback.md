# ADR 0016: Preserve the dashboard route through session expiry

**Status:** Accepted

## Decision

On an authenticated API 401 or locally expired JWT, the dashboard saves the current route, clears session and active-facility state, and redirects to login. Successful sign-in consumes the saved route. Dashboard notices use green success, red error, and yellow warning styles. Facility selectors reserve chevron padding and spacing from the user icon.

## Consequences

Users do not remain in an invalid authenticated state and resume their work after reauthentication. Feedback colors retain a consistent meaning.

Root and administrator users see the operational overview with statistics, today's appointments, and upcoming schedules. Doctors, nurses, and staff receive separate role-labeled facility workspaces instead.
