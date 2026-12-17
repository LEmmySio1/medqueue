# ADR 0049: Share the public portal shell

## Status

Accepted

## Context

The public Home, login, registration, Explore, Find Care, and not-found pages repeated or diverged from the Home page's visual frame. Repeated page headers make public navigation and account entry harder to maintain consistently.

## Decision

Use `PublicPortalLayout` for every public portal page. The layout owns the Home-derived MedQueue Flow header, contextual account action, and connected-care footer. Route-specific pages retain their own content and behavior. Login uses the same responsive editorial two-column composition as account registration while retaining its focused sign-in form; its header replaces sign-in and registration actions with one Home action.

## Consequences

Public pages present consistent branding, navigation, and footer content from one reusable component. This is a presentation-only change: public access, authentication, authorization, API contracts, and data handling remain unchanged.
