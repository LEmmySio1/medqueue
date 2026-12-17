# ADR 0033: Shared Form Controls And Session Exit

## Status

Accepted

## Context

Administrative and patient screens exposed inconsistent native select controls, text-based password visibility toggles, and account-menu treatments. Logout navigation could leave a sign-out preloader in browser history.

## Decision

Use the shared searchable dropdown for application choices, with descriptive option text and a popup no narrower than its trigger. The administrator sidebar places a full-width current-facility section before primary navigation, while authorized roles use one selector beside the account menu; its selected state shows only the facility name while available options retain address context. Its navigation contains only destinations authorized by the same role policy as the route guards. Use a shared password field with accessible eye icons and inline form validation notices. Both workspace headers use the shared account menu and a time-aware greeting that refreshes while the session is open. On logout or a detected expired session, clear local credentials and replace the current history entry with public Home.

Admin mutation forms disable editable controls, custom dropdowns, and submit buttons during requests; search/filter forms are exempt. Successful create/password submissions clear fields, while failed requests preserve values and show an error. Edit and schedule dialogs stay open on failure. Server validation and authorization are unchanged; no migration is required.

## Consequences

The UI is consistent and avoids browser validation prompts. Server-side input validation and authorization remain authoritative. Replacing history intentionally prevents returning to authenticated or sign-out UI after logout; direct `/logout` routing remains safe for legacy links.

Dashboard entry pages are separate components and are selected by role before rendering. Root and administrators receive `AdminDashboardHome.tsx`; doctors receive `DoctorDashboardHome.tsx`; nurses receive `NurseDashboardHome.tsx`; and staff receive `StaffDashboardHome.tsx`. The non-administrator pages share the dashboard presentation without exposing administrator-only measures.

`GET /api/dashboard/overview` is the facility-authorized role-dashboard data contract. It limits doctors to their own appointments and schedules; nurse and staff data remain facility-scoped. The facility patient directory permits privacy-minimized search for assigned nurse and staff roles. The dashboard pages are purpose-built per role, while their small reusable pieces live under `pages/admin/shared`.

The shared operational and patient avatar menu keeps Account Settings and Logout at the same font size so the destructive action remains equally legible without overpowering the account action.

The desktop administrative sidebar includes a separate, full-width sticky bottom user-information footer for passive identity context. It has no card border or contrasting panel and does not duplicate account actions or alter the shared header avatar menu.

The administrative workspace uses the root workspace's header-left sidebar toggle. At desktop widths it collapses the sidebar to icon-only navigation, with link titles preserving each destination's accessible label; facility and passive identity context are hidden while compact. Below the desktop breakpoint, the same control opens the existing focus-trapped navigation drawer. This is presentational only and does not alter facility context, route authorization, or API behavior.

## Verification

Run the web typecheck/build and focused UI helper tests. Manually verify the desktop compact/expanded sidebar, mobile drawer, login, registration, account-password changes, appointment booking, member creation, both avatar menus, and browser Back after logout.
