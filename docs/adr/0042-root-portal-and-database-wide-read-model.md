# 0042: Root Portal And Database-Wide Read Model

## Status

Accepted

## Context

Root users administer the connected-care network rather than a selected facility. Reusing the operational shell and its facility-scoped endpoints would make a global view ambiguous and risk an accidental client-only authorization boundary.

## Decision

Introduce a root-only top-level `/root` route family with its own shell, sidebar, top navigation, breadcrumbs, and page modules under `apps/web/src/pages/root`. Root accounts land there after sign-in. Its subpages use `/root/*`; `/admin/root/*` is explicitly excluded from the admin router base and resolves as not found. The API exposes `/api/root/*` endpoints protected by `requireRoles('root')`; queries retrieve database-wide information without active-facility context. Appointment reporting supports an optional facility filter and a dedicated cancellation endpoint as recorded below. Lists retain server-side search and pagination.

The root Doctor Schedules page uses the existing database-wide schedule read model in a full navigable month calendar. Calendar session labels open read-only details; no facility selector or root mutation is introduced.

The root Tools workspace includes the Reports page at `/root/tools/reports`. It downloads root-authorized, database-wide PDFs from `/api/root/reports/:kind` for patient, appointment, metric, directory, facility, schedule, and selected-patient medical data. Root report templates live separately from facility templates, and the endpoint never accepts a facility filter.

The root dashboard labels its appointment visual simply as Appointments and presents completed, pending, and cancelled counts from the database-wide status summary. Its metric cards and chart series use restrained, distinct semantic accents so statuses remain immediately legible without departing from the clinical UI palette.

The root Facilities table hands a selected facility into the facility-scoped admin router root as `?facilityId=<id>`, preserving the configured `/admin` browser base. Its Admin Portal action preloads the destination workspace behind the shared accessible preloader for an approximately three-to-five-second transition before navigating. The admin facility header validates that identifier against the authenticated root user's available facilities before committing it to session context.

When root users enter the facility-scoped admin workspace, its sidebar account footer exposes a compact Root Portal link opposite the root role label. Its click preloads the root shell and dashboard behind the shared loading state before navigation. Other roles never receive that link.

## Consequences

The root portal can report across the network while privileged facility workflows remain separately scoped. Both client guards and server middleware enforce the boundary. New root mutations require explicit endpoint and authorization design rather than inheriting this reporting API.

## Verification

Format changed source files, run the web and API builds, and verify a root JWT can load `/root` and `/api/root/*` while every other role receives the existing protected-route or API authorization response.

## Specialization And Workforce Summary

The desktop dashboard groups equal-height metric cards and a Chart.js appointment-status chart in the first column. Metric labels share a fixed label band, keeping their icons vertically centered and their values aligned even when a longer label wraps. Beneath the appointment chart, a bounded logarithmic Chart.js line chart compares appointment volumes for the five facilities with the greatest non-deleted appointment count over the current month and six preceding calendar months; all seven month positions are returned for each selected facility. The second-column Specializations surface stretches to the same desktop row height as the adjacent dashboard column; its list scrolls within the card when needed, without hiding entries behind a disclosure control. On narrow screens, the metrics, Appointments, trend, and Specializations stack in that order. This presentation change does not alter reporting or authorization.

The root dashboard adds Nurses, Staff, and Specializations totals and replaces Appointment Status with active-doctor counts per specialization, including zero counts. Deleted user accounts are excluded; nurse/staff accounts count once by current role, independent of facility assignments. All specialization records contribute to the specialization total. Root-only authorization and database-wide scope remain unchanged. No migration is required.

## Root Dashboard Status And User-Registration Charts

The root dashboard presents the current-month appointment status summary as a Chart.js pie chart, retaining the existing completed, pending, and cancelled semantic colors. A companion Chart.js bar chart displays active, non-deleted user accounts registered in the current Philippine month and two preceding months, including zero-count months. Both charts use the existing root-only `/api/root/overview` response and database-wide scope; no facility context, authorization change, or migration is introduced. On narrow viewports the cards stack, and from large screens onward they appear side by side.

Verification: the web production build passes. A read-only execution of the overview query against the configured database verified nonnegative integer workforce totals, coverage of every specialization, and specialization doctor counts summing to Active Doctors. Changed source formatting passes; the project-wide check reports 37 pre-existing unformatted files. API build remains blocked by TS5096; a no-emit check additionally reports the existing directory handler's `request.params.kind` string-array index typing error. Browser interaction was not verified.

## Root System Status Capacity Indicators

The root-only System Status workspace presents database capacity, total active presence, active root presence, host RAM use, and API-host filesystem free/total capacity. Active presence remains derived from the existing ten-minute heartbeat window and is informational only. The root-only endpoint returns aggregate byte counts without exposing filesystem paths, operating-system identities, patient data, credentials, or raw host errors; unavailable filesystem statistics safely render as unavailable capacity. This adds no facility context, authorization exception, migration, or operational dependency.

## Appointment Actions And Patient Detail Reporting

The appointment read model now accepts status, facilityId, and doctorId together before pagination. This is a reporting filter, not an active-facility assignment. A dedicated root-only cancellation endpoint atomically permits pending/confirmed states, requires a reason for confirmed visits, rejects invalid/oversized input, and retains cancelled records. Other root reporting remains read-only.

Reference codes open wide dialogs with patient identity and a combined Schedule. Root appointment dialogs display the appointed and attended clinicians with their specializations, plus the recorded diagnosis and prescription in a dedicated outcome section. Explicit sensitive endpoints return allowlisted contact and demographic data; credentials are never returned. Root patient dialogs use a clinical-record presentation with side-by-side names and all-time status totals. Personal fields load only after Show Sensitive Data, followed by one latest appointment with its doctor, diagnosis, and prescription; patient appointment-history search is intentionally unavailable.

No migration is required; deploy API and web together. Verification: web build and API no-emit typecheck pass (the directory parameter index type is corrected). Eight focused validation tests and the opt-in root database regression pass. The database test verifies non-root denial, combined filters, missing records, separate disclosure, the one-appointment patient summary, cancellation reasons, state conflicts, and record retention, rolling back all mutations. Appointment table and disclosure UI were verified locally. Standard API build remains blocked by TS5096; global formatting retains 37 pre-existing failures.

Final browser verification also covered patient name layout, status totals, the single latest-appointment summary, personal-data reveal, and the operational My Profile page with populated self-owned fields and sidebar navigation.

## Fast Refresh Module Boundaries

Root appointment presentation helpers and the status component now use separate modules. This lets the modal and directory page remain component-only Fast Refresh boundaries while still sharing schedule formatting and button styles. The same convention applies to facility location formatting and time greetings. No API or migration change is required; the web linter no longer reports `react-refresh/only-export-components` violations.

## Patient Record And Modal Presentation

The root patient detail endpoint returns only the latest non-deleted appointment, and the root modal places that compact clinical summary after the explicit sensitive-data section. A separate Consultations action opens an appointment-and-outcome timeline for that patient. Its facility, attended-doctor, and status filters are database-wide reporting filters, never active-facility context. The initial timeline exposes appointment metadata only; diagnoses and prescriptions require an explicit second root-authorized sensitive-data request. Root authorization and the sensitive-data disclosure boundary remain unchanged; no migration is required.

Shared dialogs now use content-responsive maximum widths within the viewport and a larger, bordered close control with a teal hover treatment. Root navigation uses regular-weight link text, a labelled header navigation control, and the same page-semantic icon family in the admin portal at the user's request. Verify desktop/sidebar collapse, mobile navigation, Escape/backdrop modal dismissal, and root patient sensitive-data reveal.

## Portal Navigation Iconography

The root sidebar uses page-semantic SVG glyphs for database-wide dashboard, search, appointments, workforce, patient, schedule, and specialization views. At the user's request, the matching admin portal links reuse that same icon family while retaining their own labels, routes, and authorization. Patient Account Settings and the shared avatar menu use the same settings glyph. No API, authorization, or migration behavior changes; verify the icon mapping in the web build and in each portal's navigation.

## Full Patient Record Route

The root Patients directory now opens a navigable `/root/patients/:patientId` medical-record page inside the root shell. It composes the former patient-details and consultation-dialog hierarchy into a read-only longitudinal record: care totals, explicitly disclosed personal demographics, appointment timeline, and separately disclosed diagnoses and prescriptions. Its provider-record-style header, summary cards, and encounter register match the facility patient view while continuing to label the network scope. The existing root-only endpoints remain database-wide and retain their independent sensitive-data boundaries. No migration is required.

The root patient care timeline has shared searchable facility and doctor filters plus a server-applied date range. Appointment history is rendered as a responsive card deck, and clinical outcomes are disclosed only for the specific appointment whose control was activated. The disclosure notice remains in place; the former bulk outcome toggle and bulk response are not used.
