# ADR 0027: Cache Only the Web Application Shell Offline

## Status

Accepted

## Decision

The web workspace registers a production-only same-origin service worker that caches the static application shell and previously fetched static assets. It provides an offline fallback for uncached navigations.

API requests, non-GET requests, JWTs, appointment data, directory data, and facility context are excluded from service-worker caching.

Signed-in portals make connectivity visible with a compact status pill rather than a top-of-screen interruption; public pages do not render it. The pill verifies the API root before showing **API online** for five seconds, distinguishes API unavailability from browser-offline state, and keeps a waiting service-worker release as a compact, user-controlled update action. A release never reloads an active clinical form automatically.

## Verification

Build the web workspace, serve the output, visit it online, and test a previously visited route with networking disabled.
