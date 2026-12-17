# ADR 0071: Protected Route Return And Session Expiry

## Status

Accepted

## Context

Unauthenticated visitors who opened a protected route were sent to sign-in without a reliable way to resume the original destination. Expired sessions could reload public Home rather than the sign-in page, leaving stale protected-view state in the browser flow.

## Decision

Route guards save only a same-origin, non-account-entry path before redirecting an unauthenticated visitor to `/login`. After a successful sign-in, the login page consumes that path once and performs a full browser navigation to it. If no path is pending, it opens the user's role-appropriate portal.

Expiry detection and authenticated API `401` or `403` responses clear the JWT and facility context while preserving the current validated protected path for one post-login return. This behavior is shared by JSON requests, uploads, downloads, avatar requests, and realtime streams. Protected routes also recheck on tab visibility, window focus, browser-history restoration, and their existing periodic check, so a backgrounded page cannot resume with a stale token. Expiry fully replaces the current page with `/login`. The marker prevents the login redirect from overwriting the protected path. Return paths are validated before use to reject external and account-entry URLs.

## Consequences

Sign-in resumes a saved path only within the account's portal. Root accounts may also resume facility portal paths. Other cross-portal paths return to the signed-in account's home.

Visitors can authenticate in response to a protected deep link or an expired/rejected session without losing their intended destination. Session data and active-facility context are still cleared before sign-in. Client-side routing improves continuity only; API authorization remains the authority, so a newly signed-in account that lacks the required role still receives the normal not-found response.

## Verification

Run the web lint and production build. Manually verify an unauthenticated protected deep link, successful sign-in return, token expiry while a protected view is open or backgrounded, and authenticated API `401` and `403` responses from each portal.
