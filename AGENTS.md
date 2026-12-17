# MedQueue Flow contributor guide

## Package manager

- Use Node.js 22+ and pnpm.
- Install with `pnpm install`; start both apps with `pnpm dev`.

## Focused commands

| Task                             | Command                               |
| -------------------------------- | ------------------------------------- |
| Web build                        | `pnpm --filter @medqueue/web build`   |
| Web lint                         | `pnpm --filter @medqueue/web lint`    |
| API build                        | `pnpm --filter @medqueue/api build`   |
| Utilities build                  | `pnpm --filter @medqueue/utils build` |
| One Node test                    | `node --test tests/<name>.test.js`    |
| One-file formatting check        | `pnpm exec prettier --check <path>`   |
| Maintained-file formatting check | `pnpm format:check`                   |

Do not include production build checks in validation for now.

## Commits

- Never add `Co-Authored-By: GPT-5 <noreply@example.com>` to a commit.
- Each commit must contain only an accurate, focused commit message for the intended change; do not add attribution trailers.
- After every change, stage the intended files and create a commit once focused validation passes. Do not stage unrelated user changes.

## Repository conventions

- Do not edit generated `dist/`, lockfiles without dependency changes, `.env` files, `apps/api/src/database/database.sql`, or unrelated user changes. Never commit credentials, tokens, database URLs, patient data, or raw database errors.
- Server deployments must preserve API and web `.env` files and restore any missing file from that run's backup before activation. Complete environment, runtime, and database backups under `~/medqueue-backup` before migrations or live-file replacement; use backward-compatible migrations for automated rollouts.
- The `develop` release workflow updates the root `package.json`. Use `feat:` or `feat(scope):` in feature PR titles or commit subjects to trigger a minor bump. See the release policy in `README.md` for breaking releases.
- Update the relevant README and ADR for behavior, architecture, operations, authorization, or deployment changes. Update this guide only for durable contribution rules.
- Format changed source, run focused validation, and add tests for non-trivial pure logic.
- Keep reusable, environment-appropriate helpers and types in `@medqueue/utils`; do not pull Node-only dependencies into browser code.
- Use project-local skills when applicable: database work in `.agents/skills/database-skills-main`, UI work in `.agents/skills/ui-skills-main` or `.agents/skills/frontend-design`, and design tokens in `.agents/skills/ui-ux-pro-max-skill-main`.

## Web conventions

- Keep API calls in `apps/web/src/api.ts`, route composition and guards in `src/routes`, portal pages in `src/pages`, shared layouts and controls in `src/shared`, and pure helpers in `src/utils`.
- Use lazy route boundaries with accessible loading and guards. Public, admin (facility-scoped), root (database-wide), and patient portals stay distinct; root never uses active-facility context.
- Use Tailwind and shared controls. `src/app.css` owns tokens and cross-component primitives; do not add CSS/SCSS modules or restore `src/styles`.
- Use the shared `SearchableDropdown` component instead of native `select` elements in portal forms.
- Preserve accessible, responsive clinical UI: visible focus, reduced-motion support, shared dialogs/dropdowns, inline validation, pending-state mutation controls, and Philippine dates with 12-hour display times.
- In administrator and root form labels, keep optional metadata inline and mark required fields with a red asterisk; prefer the shared `FormLabelText` primitive for explicit label metadata.
- Keep the login trusted-device choice concise: use its explicit label without duplicating session-duration or shared-device guidance in the form.
- Use the shared `TableActionButton` for administrator and root table action cells: neutral for view, informational for edit, success for confirm, primary for workflow handoffs, and danger for destructive actions.
- `RootDirectoryTable` already renders the row's neutral View action; use `renderActions` only for additional actions so a row never shows duplicate View controls.
- Keep personal account actions in the shared avatar menu rather than administrator or root sidebars. Add administrator/root utility workspaces after Template Manager and protect their routes at the matching portal scope.
- Keep administrator and root page widths in their dashboard shells: both use the shared `max-w-7xl` portal container, and child pages must not add a competing outer max-width or page padding wrapper.

## API conventions

- Validate at boundaries, use parameterized SQL/Drizzle, return intentional 4xx errors, and let unexpected errors reach `errorHandler`.
- Enforce authorization in the API: patients access only their records; facility operations require an active assignment; root routes remain root-only under `/api/root/*` and never accept facility context.
- Keep models, services, and routes separated. Keep migrations and seeds safe, documented, idempotent where feasible, and free of secrets or patient data.
- Map root account directory kinds to access roles explicitly; do not derive roles by trimming plural directory names because `staff` is already singular.
