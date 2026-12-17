# ADR 0005: Add a Production Application-Shell Service Worker

## Status

Accepted

## Decision

Production builds generate a dependency-free, same-origin service worker from the Vite output. It precaches the revisioned application shell, all emitted route chunks, and the offline page before installation. New workers wait for an explicit user-selected reload, preventing an automatic refresh during clinical entry.

The worker never caches API requests, authorization-bearing requests, private/no-store responses, managed files, reports, avatars, range requests, or non-GET requests. Healthcare and session data therefore remains live-only and is not persisted in browser caches by this feature. The shared offline banner makes this limitation explicit. Account Settings includes a support-only application-file refresh that targets only the MedQueue worker and cache namespace.

Production hosting must serve the app on HTTPS, rewrite non-API deep links to `index.html`, revalidate `service-worker.js` and HTML, and use long immutable caching for hashed `/assets/` output. The worker controls only its own origin; `VITE_API_URL` remains a live API dependency.

Development registration is deliberately opt-in through `VITE_ENABLE_SERVICE_WORKER=true`. Vite serves a no-cache worker with a minimal shell precache so maintainers can exercise the lifecycle locally without making it part of ordinary HMR work.

## Verification

Run `pnpm --filter @medqueue/web test:unit` and `pnpm --filter @medqueue/web build`. Serve the production output, visit once online until installation completes, then test public and protected route shells with the network disabled. Inspect Cache Storage to confirm no API, authenticated, file, or report response is present.
