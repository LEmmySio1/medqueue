# ADR 0064: Resolve browser titles from router routes

**Status:** Accepted

## Context

The operational workspace is mounted with `/admin` as a React Router basename. Detail routes therefore have a router-local pathname such as `/patients/42`, while the browser URL is `/admin/patients/42`. Browser-title code that mixes those representations can fail to recognize a valid detail route and incorrectly display “Page Not Found”.

## Decision

Use `useLocation().pathname` as the route input and pass only the active admin-basename state needed to distinguish the operational dashboard root from the public home route. `pageTitleFor` normalizes the optional `/admin` prefix. Static entries cover each declared page route; exact dynamic matchers cover patient records, doctor and nurse profiles, appointment details, and patient consultations. Root routes remain explicit because they are never mounted under the admin basename.

## Consequences

Every rendered portal page and subpage receives its intended document title regardless of whether it is evaluated through the admin basename or its full browser URL. “Page Not Found” remains the fallback only for a route without a destination component. Route authorization behavior and URL structure do not change.
