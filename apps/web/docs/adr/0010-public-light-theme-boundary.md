# ADR 0010: Public Light Theme Boundary

## Status

Accepted

## Context

MedQueue Flow uses an optional saved light/dark appearance for signed-in portals. Public pages are a patient-facing introduction to care and must retain a clean, light clinical presentation regardless of a visitor's prior signed-in preference.

## Decision

Public routes mark the document as public and force the rendered theme to light. Theme loading retains the signed-in user's requested preference separately, so leaving a public route restores the saved patient, administrator, or root portal theme. Public controls use light surfaces with readable teal or slate foregrounds; dark filled utility controls are reserved for signed-in portal contexts.

## Consequences

Public screens remain visually consistent for anonymous and signed-in visitors. Signed-in portals preserve their saved appearance after navigation through public content. New public components must not rely on dark-theme overrides or dark default fills.

## Verification

Run `pnpm --filter @medqueue/web lint` and `pnpm --filter @medqueue/web build`. Manually verify a dark-preference user sees light public pages and returns to their saved theme on entering a signed-in portal.
