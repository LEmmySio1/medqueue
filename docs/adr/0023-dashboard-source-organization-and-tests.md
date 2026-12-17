# ADR 0023: Dashboard source organization and dependency-free tests

## Status

Accepted

## Context

The dashboard is intentionally lightweight and does not currently ship a browser test runner or formatter dependency. Shared controls had duplicated filtering logic and several compact files were difficult to maintain.

## Decision

Keep route composition and page behavior unchanged while documenting shared components with concise comments, extracting reusable facility filtering and menu sizing helpers to `src/utils/`, and covering those helpers with Node's built-in test runner. Keep `src/styles/theme.scss` as a self-contained global entry point for reliable Vite/Sass resolution, while retaining documented SCSS partials for a future incremental style migration.

## Consequences

Developers can test facility search behavior without a DOM or dependency installation. New shared styles have a clear home, and the existing theme remains compatible with the Tailwind browser runtime. A browser-level component test runner and automated formatter can be introduced later as a separate dependency decision.

The patient search scope is deliberately a client-side presentation filter over the already authorized facility/availability result set; it does not broaden API access. It is presented as a custom input-group dropdown limited to Doctors and Facilities to keep the search field compact and specific, with a CSS chevron, focus ring, and elevated option surface for predictable alignment and readability.

Patient routes also run the shared session-expiry monitor, ensuring expiry follows the same `/logout` full-refresh flow as administrator routes and lands on the public home page.

The dashboard idle timeout is monitored globally in both protected workspaces, while the API default JWT lifetime is two hours so configured idle windows are not undercut by a 15-minute token expiry.

Patient search submission is server-backed through the role-specific directory search endpoint, keeping results database-driven and scoped to active doctors/facilities.

The input group uses responsive sizing at narrow breakpoints so the search icon, text field, clear control, and scope dropdown remain visible without horizontal overflow.

Search result detail labels are rendered with emphasized teal typography, separating field names from values while preserving the borderless, divider-based result layout.

Interactive doctor and facility result names use a shared larger, bold result-name style with explicit CSS sizing so global button rules cannot shrink the primary action.

The reusable `AccountMenu` component owns the patient and administrator account-card structure, gear and explicit sign-out icon treatments, and outside-click dismissal so account settings and logout behave consistently across protected dashboards.

## Verification

Run `pnpm --filter @medqueue/web test:unit` and `pnpm --filter @medqueue/web build`.
