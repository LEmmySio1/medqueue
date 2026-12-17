# 129. Pending setup landing page for unassigned facility accounts

## Status

Accepted

## Context

Root users may provision administrator, doctor, nurse, and staff accounts before selecting a facility. Those accounts must not enter a facility portal without an active, authorized assignment.

## Decision

The root user form presents an optional facility selector for facility-scoped roles and creates the applicable staff or doctor assignment when selected. Authentication includes a server-derived facility-assignment claim in the short-lived session token. The public main navigation uses that claim to withhold **My Portal** and public Register/Sign In links from unassigned facility users, while patients and root users retain their portal link. Only signed-in, unassigned facility roles can open `/admin/pending-account-setup`; patients, root users, assigned facility users, and unauthenticated visitors are redirected elsewhere. Unassigned facility roles are redirected from sign-in and all administrator routes to that landing page, which explains that an administrator or support must complete setup.

## Consequences

Provisioning and assignment can be completed in one root workflow, while intentional unassigned accounts remain unable to access operational data. Assignment status is recomputed at login and token refresh, so revocation or later assignment takes effect with the next session refresh.
