# ADR 0020: Standardize Dashboard Confirmation And Feedback UI

**Status:** Accepted

## Context

The dashboard used browser-native confirmation prompts for destructive actions and repeated ad hoc field, notice, and status styling. This created inconsistent feedback and did not match the operational console’s visual language.

## Decision

Focused modules under `apps/web/src/shared/components` provide the shared confirmation dialog, notice, status-chip, loading-state, and icon-action primitives. Every dashboard remove or delete request must wait for an explicit confirmation through the dialog. Dialogs support Cancel, Escape, and backdrop dismissal without triggering the action.

All dialogs compose `apps/web/src/shared/components/Modal.tsx`. The modal header contains the title and an accessible close icon, only the body scrolls, and the right-aligned footer always offers Close (or Cancel for confirmations) before any additional action. Existing directory, appointment, and schedule dialogs share this structure.
The modal traps keyboard focus, restores focus on dismissal, and supports Escape and backdrop close. The web production build verifies the migration; a repository-wide formatting check still reports pre-existing formatting differences in imported `.agent/` reference material, which is not product code.

Modal sizing is explicit and viewport-aware: `full` fills the available width, `large` uses roughly half of the desktop viewport, `medium` (the default) uses roughly two-fifths, and `small` uses roughly three-tenths. Every size uses the available width on mobile and is centered in both axes. Dialogs never exceed 90% of the dynamic viewport height. The close control remains an accessible icon-only button, but is visually borderless and shadowless; only its icon receives a restrained teal hover treatment. This is a presentation-only change with no API, authorization, migration, or rollout change.

Fields use the shared dashboard input treatment. Feedback colors are semantic: green for success, yellow for warning, red for danger, and light blue for informational states. Buttons, navigation, page titles, labels, breadcrumbs, and tabs use title casing.

The administrator overview keeps its refresh feedback within the Today’s Appointments panel header. An accessible circular spinner sits opposite the title while the facility overview loads, replacing the separate “Loading Facility Activity” message. This presentation-only behavior does not alter API contracts, authorization, migrations, or rollout.

## Consequences

New dashboard views must reuse these primitives rather than adding browser confirmations or bespoke semantic color mappings. Verify with `pnpm --filter @medqueue/web build`.
All dashboard dialogs share a standard modern surface: blurred backdrop, elevated shadow, consistent 3px radius and heading rhythm, and a short entrance animation that respects reduced-motion preferences.

Portal detail dialogs additionally compose the shared `RecordDetailSection` and `RecordDetailGrid` components. Admin and root appointment, patient, schedule, directory, and search dialogs use the same clinical hierarchy: a terse teal eyebrow, optional section title, slate-200 field surfaces, uppercase field labels, readable values, and intentional code or metric emphasis. This is presentation-only: detail payloads, explicit sensitive-data reveals, facility scope, root access, and all API authorization remain unchanged. No API, database migration, or rollout action is required.

Patient detail dialogs additionally lead with `PatientRecordHeader`, which visually separates the patient identity band from care history and protected data. The admin version states its active-facility scope; the root version labels the network record and preserves the explicit root-only sensitive-data request. No patient fields are added to either default response.

Account management is exposed from the header avatar menu. Account Settings provides password changes and a locally persisted idle timeout; sidebar account identity and sign-out controls are intentionally omitted.

The password form requires matching confirmation before submission and uses the common centered Show/Hide control on all password fields so the security interaction remains consistent with the rest of the dashboard.

The avatar menu presents the signed-in identity as an elevated profile card with a role badge and isolates Logout from global button styles. Logout remains transparent by default, uses a soft red hover/focus surface, and a slightly stronger active surface.

Doctor schedule management now uses a responsive month calendar as its primary listing surface. Existing facility/doctor filtering and schedule creation continue to use the same scoped API.

Schedule creation is deliberately modal-based: the calendar remains the primary context while a centered labeled form handles adding a slot and can be dismissed without leaving the page.

The account popover follows menu conventions with text-style rows, a subtle open animation, and semantic danger styling for Logout.

Its identity block displays the user initial, name, email, and role, while menu rows use compact visual cues without reverting to button-like surfaces.

Logout is separated by a subtle divider and uses restrained danger emphasis as a text-style action.

Logout presents a blocking signing-out preloader while the logout request completes and before navigation to sign-in.

The client holds that preloader for approximately 3.5 seconds before starting logout and redirect, providing clear feedback for the transition.

Operational data tables use the shared `mq-data-table` primitive. It gives appointment, directory, and schedule views the same compact headers, readable row spacing, subtle teal hover feedback, and fixed-width action columns.

Authorized root and facility directory responses may include the account's existing avatar URL for compact presentation. The web client renders it through the shared `UserAvatar` control and substitutes an accessible person icon for absent, empty, or failed sources; the raw URL is not shown as table content. This presentation addition does not alter avatar-media authorization or facility/root access rules.

Admin and root data tables must replace their `tbody` with one full-width, accessible loading row for an in-flight request. Their data rows, no-match, and empty content are rendered only after that request settles, so a temporary empty result does not imply that the search completed.

When a detail action starts a scoped read request, its shared modal opens immediately. The modal body shows the loading state until the detail payload is available, then replaces it with the normal clinical detail presentation; request failures render as inline dialog feedback. This changes neither API payloads nor existing authorization, facility-scope, or sensitive-data boundaries.
