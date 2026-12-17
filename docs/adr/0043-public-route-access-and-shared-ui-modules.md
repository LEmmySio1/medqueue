# 0043: Public Route Access And Shared UI Modules

## Status

Accepted

## Context

Public content should remain available for product exploration even when a browser has an authenticated dashboard session. The former root-route redirect prevented signed-in visitors from viewing Home, and the 404 action set mixed session expectations. A single shared UI module also grouped unrelated presentation primitives together.

## Decision

Keep `/`, `/login`, `/register`, and `/explore` public and directly renderable with or without a session. Home detects an existing session only to replace its Sign In action with Go To Portal, targeting `/patient`, `/root`, or `/admin` by role; it does not show an account-creation prompt to signed-in visitors. The modern public 404 view has no logout action and uses a root-relative browser link to `/`, avoiding any router-base or role redirect.

The public Home capabilities footer is the terminal page region. When the page content is shorter than the viewport, the main content region expands so the footer remains at the viewport bottom.

Move notices/status chips, loading state, confirmation dialog, and icon action into focused modules under `apps/web/src/shared/components`. A component index re-exports those shared UI contracts; `apps/web/src/ui.tsx` is removed.

Administrator and root loading, facility-switching, and portal-opening transitions share a lightly translucent full-viewport overlay. Loading labels explicitly suppress text, box, and filter shadows so they remain crisp in both themes.

## Consequences

Public pages never reveal protected data or relax workspace route guards. The portal action is only a navigation convenience; authorization remains enforced by existing route guards and API middleware. The footer and shared-loading adjustments are presentation-only; no API endpoint, database migration, or rollout sequencing is required.

## Verification

Run Prettier on changed web sources, `pnpm format:check`, and `pnpm --filter @medqueue/web build`. Manually verify signed-out and signed-in access to every public route, Home’s role-specific portal action, the flush Home footer, and the 404 Return To Home link from an admin-base URL.
