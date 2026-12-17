# ADR 0123: Authenticated public-portal account controls

## Status

Accepted

## Context

Public pages remain available to authenticated visitors, but the shared header continued to show Register and Sign In. Home also continued to offer Sign In, even though an active account cannot use either account-entry route.

## Decision

The public portal reads the existing browser session when it renders. Visitors with an active session do not see Register or Sign In in the shared main navigation, and public-page calls to action do not show registration or sign-in actions. Instead, the navigation shows a visually distinct **My Portal** link immediately after Contact Us. Existing non-authentication actions remain available. The link uses the shared role-to-portal mapping so patients open `/patient`, root users open `/root`, and facility users open `/admin`.

## Consequences

Public links to `/admin` perform full-page navigation so the application initializes the facility router with its `/admin` basename. A signed-out visit to that landing page uses the existing sign-in redirect.

This is a presentation-only change. Public routes remain directly accessible, and account-entry routes continue redirecting authenticated visitors through their existing guard. Authorization, API behavior, and session storage are unchanged.
