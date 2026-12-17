# Dashboard Project Guidance

The dashboard is the React/Vite operational console and patient portal.

- Keep page implementations in their portal folders, one page or page-specific helper per file. Keep `src/routes/routes.tsx` focused on route composition and guards.
- Use **admin portal** for `/admin` and `src/pages/admin`, **root portal** for `/root` and `src/pages/root`, **patient portal** for `/patient` and `src/pages/patient`, and **public portal** for `/`, `/login`, `/register`, and `/explore` with `src/pages/public`.
- Keep public pages in `src/pages/public`, route guards in `src/routes`, layouts in `src/shared`, and reusable UI in `src/shared/components`. Do not restore the old `src/components` location or put page JSX into the route map.
- Keep page and workspace-shell imports lazy at route boundaries. Wrap lazy routes in an accessible loading fallback, and render protected page chunks only after their authorization guard succeeds.
- Add JSDoc to exported pages, components, route guards, and public helpers with a concise purpose and a short JSX or function usage example.

- Keep API access in `src/api.ts`; keep route composition in `src/routes` and page-level views in their portal folders.
- Keep root-only pages and their shell in `src/pages/root`. Root workspace reads use `/api/root/*`, never the facility selector or facility-scoped operational endpoints.
- Keep root dashboard charts database-wide: appointment status remains a current-month semantic pie summary, while user-account history displays registrations for the current Philippine month and two preceding months from the root overview response.
- The root Facilities table’s Admin Portal action preloads the selected facility’s admin workspace behind the shared accessible preloader for approximately three to five seconds before redirecting with `?facilityId=<id>`.
- Use Tailwind CSS utilities for layout, custom presentation, and interaction states. Keep the existing ink, clinical teal, mint, and semantic status colors through `src/app.css`; use utility, arbitrary-value, and pseudo-state variants instead of CSS/SCSS modules. Do not recreate the old `src/styles` layer.
- Keep dark administrator and root component borders on the shared `--portal-border` token in `src/shared/scss/themes/dark.scss`; it is 10% darker than the raised dark component surface (`#1f272f`).
- Keep administrator and root signed-in sidebar footers on the shared `--portal-sidebar-account` token so they remain deeper than the navigation ground in dark mode.
- Preserve the existing semantic report-card accent colors in dark mode through the scoped `report-card__tone` overrides; do not broaden that exception to unrelated component surfaces.
- Design each UI surface and icon for a modern, precise, calm medical experience. Text and icons must be clearly readable against their backgrounds, with visible focus and disabled states.
- Public routes always use the light, clean clinical theme. Dark theme is available only in signed-in patient, administrator, and root portals; public controls must use light surfaces with high-contrast teal or slate foregrounds rather than dark fills.
- Format displayed dates and times through `src/utils/dateTime.ts`: readable `en-PH` calendar dates and 12-hour AM/PM times. Timestamp displays use the validated `VITE_TIMEZONE` value, which defaults safely to `Asia/Manila`; date-only values and raw appointment clocks remain timezone-neutral. Keep machine formats in form values, API requests, and schedule matching.
- Admin mutation forms lock fields and submit actions while saving, clear successful create/password entries, and preserve failed entries with an error. Search/filter forms are exempt.
- Keep the staff Create Appointment card aligned to the top and sized by its content, even when the adjacent appointment panel is taller.
- Operational dashboard panels may use an internal desktop scroll region; narrow layouts retain normal page flow.

- Keep `/explore` public, link it from Home, and distinguish working features from planned objectives. Parallax must be decorative only, performant, and static for reduced-motion users.
- Review repeated UI patterns for shared components in `src/shared/components`; preserve the separate patient and operational API endpoints and authorization rules when sharing presentation.
- Keep patient Find Care doctor/facility-only. Operational Search uses its own facility-scoped role categories but shares accessible dropdown and modal primitives, suggestions, submit controls, result details, and empty/error feedback.
- Preserve search text when changing the operational category or patient Find Care scope. Clear category-specific results and cancel stale requests without clearing the textbox.
- In operational appointment search, lead suggestions, result links, and detail titles with the patient name. Keep reference codes visible as secondary details and available for exact suggestion submission; never show another facility's results.
- Keep Today’s Appointments next to Dashboard for doctors and facility admins. Doctors see My Appointments. Use Referrals for a handoff to another doctor. Facility admins default to All Doctors and can open appointment details. Both queues refresh on facility change and use active-facility authorization.
- Keep doctor dashboard data current across facility switches and midnight. Its appointment preview shows today’s confirmed visits and ongoing consultations for the treating doctor at the selected facility. Use the dashboard API’s pending decision totals. Upcoming schedules include only sessions that have not ended. Its metric cards are facility-wide like every other operational dashboard.
- Use `shared/DashboardMetrics` with the same Today’s Appointments · Current Facility context on root/admin, doctor, nurse, and staff dashboards; pass only stats returned by the authorized active-facility overview.
- The daily card deck orders ongoing, confirmed, pending, completed, cancelled, then referred. Use the shared searchable queue and status controls. Only doctors can start a confirmed consultation, and only the attending doctor can resume or complete their ongoing visit. Refresh after transitions.
- Doctor daily cards expose patient, reference, status, appointed doctor, specialization, date, and time without a Details button or modal; preserve readable clinical hierarchy, keyboard focus, and reduced-motion behavior.
- Render the ongoing visit first in the doctor card deck. The appointed doctor section spans the card width as a seamless band, not an inset panel.
- Keep cards visible during manual/automatic refresh, with quiet feedback and stale-request cancellation. Use a green left border for ongoing and gray for confirmed. Offer reason-required Cancel only on confirmed cards, using the shared confirmation dialog.
- Include pending and cancelled appointments in the personal and facility daily queues. Pending, completed, cancelled and referred cards have no doctor transition controls. Show any recorded cancellation reason.
- Keep patient Profile in the shared patient shell and main navigation. Load and save only the signed-in patient's person fields via `/profile/mine`; show inline validation and disable all controls during save.
- Keep the MedQueue logo mark and Connected Care Network slogan visible in the shared patient header across routes, with responsive spacing and an accessible link to patient home.
- Consume doctor display names only through API response contracts; the browser must not depend on physical `doctors` table name columns.
- The production service worker is generated from `src/offline/service-worker.js` by the Vite build. It may precache only revisioned same-origin application-shell/static GET assets; never cache `/api/`, authorization-bearing, `private`/`no-store`, file/report/avatar, range, or mutation responses. Do not auto-activate updates: users select reload from the shared notice.
- Development-worker testing is opt-in with `VITE_ENABLE_SERVICE_WORKER=true`; Vite serves it with `no-cache`, using a minimal shell precache plus the same runtime safety policy. Clear it before normal HMR work.
- Use shared UI components for dialogs, notices, loading states, account menus, and modal close controls.
- Shared and page-local data-table action cells size to their inline action group and do not wrap controls; email columns use `EmailAddress` so long addresses truncate with a full-value hover tooltip.
- Use `src/shared/components/Modal.tsx` for dialogs: title and close icon in the header, overflow-auto body, and right-aligned footer with a default Close action followed by optional custom footer actions.
- Use the modal `full`, `large`, `medium` (default), and `small` viewport-aware sizes. Keep dialogs centered and below 90% of the dynamic viewport height; mobile sizes use available width. The accessible close icon is borderless and shadowless, with hover feedback limited to the icon.
- Preserve role and facility guards, 3px control radii, accessible labels, and responsive desktop/mobile behavior.
- Keep the operational sidebar available as a mobile drawer with the same role-filtered links and facility context; provide accessible open/close controls, backdrop and Escape dismissal, and focus containment.
- Treat facility display fields returned by the API as incomplete at runtime: shared selectors must safely handle a missing address and show a clear fallback instead of throwing.
- Patient appointment creation must surface duplicate-schedule conflicts with a warning and details modal. Cancellation reasons are optional for pending appointments and required for confirmed appointments.
- Keep patient, administrator, and root appointment registers sortable with an explicit Updated column; their default order is most recently updated, while API authorization and portal scope remain unchanged.
- Update this README and an ADR for user-visible behavior changes; format affected files and run `pnpm --filter @medqueue/web lint` and `pnpm --filter @medqueue/web build`.

See the root `AGENTS.md` for repository-wide conventions.

## Documentation set

Keep this file, `README.md`, and `docs/adr/` aligned when dashboard routes, API contracts, facility authorization, session behavior, or shared UI rules change. The README introduces local development and behavior; ADRs retain decisions that need durable context.

The doctor-only Patient Consultation route under `/admin` places Current Consultation and History tabs after the Active Consultation card. Its ongoing-outcome edit flow must use the shared confirmation dialog before clinical edits; completed outcomes are read-only. History stays limited to the selected patient and active facility and uses the shared Philippine date/time display format.

Consultation diagnosis and prescription authoring uses the page-specific minimal Tiptap editor with accessible formatting controls and no live preview. Store its schema-constrained structured document and render it only through the fixed Tiptap schema; never render clinician-entered raw HTML. Legacy Markdown outcomes remain read-only through `MarkdownContent`.

TipTap editors and standalone document surfaces use the shared white `tiptap-document` treatment in both themes. Inline read-only outcomes in patient records inherit the surrounding record's colors. Report templates also use `tiptap-report-document` for fixed office-document colors.

Use `shared/components/TabbedUi.tsx` for all tabs and tab panels. It owns controlled ARIA semantics, arrow/Home/End keyboard navigation, selection, and panel association. The modern consultation-style underline is its default visual treatment; reserve the surface variant for intentional compact controls.

`SearchableDropdown` renders its popup through the document body, automatically bounds it horizontally and vertically to the visible viewport, and uses the standard white input surface, silver border, teal focus state, and mint selected/hover states. Preserve explicit placement/alignment only for intentional exceptions.

All native text inputs, textareas, and selects inherit the dropdown’s clinical-teal border and soft teal 4px focus ring from `app.css`. Preserve the checkbox/radio accent treatment and apply the same focus state to any intentionally borderless integrated-control container.

White bordered section/article cards inherit a Tailwind baseline: slate-200 border, 3px radius, `shadow-sm`, and `self-start` to preserve content height in flex/grid layouts. Do not remove an explicitly documented fixed-height internal-scroll panel.

Use the shared Tailwind action classes for standard form, dialog and workflow buttons. Keep custom controls on their existing component styles. Do not add `mq-*` or page-specific CSS classes. Use clinical teal for normal actions, slate/white for secondary, sky for info, emerald for success, amber for warning, and red for danger; every button has transition, visible keyboard focus, and disabled cursor/opacity states.

Patient booking and staff appointment creation provide an optional, bounded Patient Complaints textarea. The patient may view their own saved complaint in their appointment list; operational users may view it only in the already-authorized appointment details dialog.
