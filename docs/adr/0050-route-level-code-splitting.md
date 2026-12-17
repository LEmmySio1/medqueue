# ADR 0050: Route-level web code splitting

## Status

Accepted

## Context

The web entry bundle eagerly imported every public, patient, and operational page. Visitors downloaded code for unrelated workspaces before seeing their first screen.

## Decision

The shared portal transition backdrop uses 70% opacity. Its loading label stays fully opaque and white in both themes.

Load page components and the operational shell with React `lazy` at route boundaries. Keep routing, session checks, and authorization guards in the entry bundle, and render protected page code only after the relevant guard permits the route. Use one accessible `Suspense` loading state while route chunks arrive. Keep the shared route-presentation layer outside that `Suspense` boundary and signal it from administrator and root sidebar links, so its preloader covers the current page immediately when navigation begins rather than waiting for a lazy route chunk. It also announces every URL transition, including browser Back/Forward navigation, and updates `document.title` from the destination route. Its spinner renders directly on the translucent overlay without an opaque white container, and loading or portal-opening labels have no text shadow in either theme. Preserve the existing theme, API calls, and service-worker restriction against caching API or patient data.

## Consequences

Initial JavaScript is smaller; the first visit to each route can incur a small additional chunk request. A route loading state may briefly replace the current view during navigation, and all in-app URL changes receive clear visual feedback and an accurate browser title. The public 404 action uses a browser-root link rather than a router-relative route so it reaches public Home even when the active router base is `/admin`. Existing authorization and database behavior are unchanged.

## Verification

`pnpm --filter @medqueue/web build` passes. The production entry JavaScript is 245.74 kB (78.57 kB gzip), compared with approximately 371 kB (106 kB gzip) before the change. Web tests run with Vitest from `apps/web/tests/unit` and `apps/web/tests/integration`; API unit and opt-in database checks run from the matching `apps/api/tests` folders.

The immediate sidebar-preloader update was formatted with Prettier, passed `pnpm format:check`, and passed `pnpm --filter @medqueue/web build`. It changes no API contract, authorization rule, or database rollout.
