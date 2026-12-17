# ADR 0021: Scope Patient Directory And Operational Dashboard To A Facility

**Status:** Accepted

## Context

The Patient directory previously exposed a global account listing and was root-only, although appointment care is facility-scoped. The operations dashboard also used generic rendering that did not clearly present its appointment and schedule records. Local development data did not include doctor schedules.

## Decision

`GET /api/admin/directory/patients` now requires `facilityId` and returns only patients with a non-deleted current or historical appointment at that facility. Root, administrator, and doctor roles may access it only when authorized for the selected facility. Other facility directories remain unavailable to doctors.

The dashboard home presents daily operations: the current-day confirmed appointment count, confirmed male and female patient counts for today, today’s appointments, and the next eight doctor schedule sessions. Demo data creates 3–6 randomized upcoming schedule entries for each seeded doctor at that doctor’s assigned facility in the existing transaction. A separate, idempotent demo appointment seed creates exactly 200 patient appointments for each active facility with a valid doctor assignment, from the current date through 31 December 2026 after the workforce directory has been seeded.

The Today’s Appointments panel keeps the nearest five records and presents patient and doctor details without a redundant status chip. Each row displays the localized appointment date above its time. Its API query falls back to the linked person profile when a doctor record does not contain names and includes patient contact and specialization fields for complete operational display. Upcoming Doctor Schedules omits a redundant count badge from its header.

Pending appointment confirmation uses a dedicated solid teal action style, separating approval from the neutral details action while preserving the dashboard's semantic success color.
The related confirmation dialogs place their event icon inline with the title and use a success confirm button for approval or a danger confirm button for cancellation.
Admin and patient side logout preloaders use a randomized one-to-three-second delay before the session is cleared and the browser redirects.
Both dashboard appointment cancellation dialogs collect an optional reason and preserve the existing ownership and facility authorization checks when submitting it.
The reason is optional for pending appointments and required for confirmed cancellations; the API enforces the same rule as the dashboard modal.
The patient appointment list uses a concise “Cancel” action label while confirmation remains explicit in the modal.
The desktop appointment panel reserves an additional 30px of viewport breathing room and keeps row overflow internal.
The desktop appointments shell suppresses page-level vertical overflow so the list owns scrolling.
The patient appointment endpoint rejects duplicate active schedules for the same patient/date/time and returns the existing appointment summary so the patient UI can open it in the shared details-modal pattern.
The booking form consumes the active facility directory and the API revalidates facility activity during appointment creation.
The patient appointments workspace uses page-specific copy, a content-sized booking card, and an internal desktop list scroll to avoid unnecessary page-level vertical scrolling.
At desktop widths its page shell is constrained to the viewport so the list, rather than the document, owns overflow scrolling.
Appointment details use a structured summary with merged names, emphasized labels, localized date and 12-hour time, a separate doctor/specialization section, full-width notes and cancellation reason fields, and role-aware appointment ID visibility.

## Consequences

The Patients UI always sends its active facility and cannot show unconnected patient accounts. Existing users must select an authorized facility before browsing patients. The appointment seed is also independently idempotent so it can populate existing development directories without recreating workforce accounts. Verify with `pnpm --filter @medqueue/api build` and `pnpm --filter @medqueue/web build`; the API build remains subject to its documented compiler limitation.
Patient detail access uses a dedicated facility-scoped endpoint restricted to root, administrators, and doctors. It returns only patient identity and appointment summary fields, intentionally excluding sensitive profile data from dashboard responses.

The dashboard patients listing opens those privacy-minimized details in an accessible modal when an authorized user selects a patient row, with labeled fields and a clear close action.
Patient detail access is initiated by an explicit icon button in the Actions column for predictable keyboard and pointer interaction.
The patients directory has a dedicated presentation with privacy context copy and facility-focused table styling to distinguish operational patient review from other directories.
The appointment count column is presented as “Visits” and uses content-sized alignment to avoid excess table width.
The Visits metric is omitted from the directory table and remains available in the privacy-safe patient details modal.
The patients listing includes a dedicated facility census header that communicates total records and current-or-previous visit scope.
Patient table columns use fixed proportions for identity fields and a content-sized Actions column; the listing wrapper suppresses internal vertical overflow on desktop.
Patient data columns support client-side ascending/descending sorting, while Actions remains fixed; email width is constrained and horizontal overflow is suppressed.
Patient identity and contact columns use natural table sizing; explicit sizing is reserved for Actions only.

Detail and edit modal dismissal uses the shared icon-only close control with accessible naming and tooltip; confirmation dialogs continue to expose an explicit Cancel action.

Doctors and Nurses share the facility directory presentation with sortable natural-width columns, assignment controls, inline loading feedback, and selectable 20/50/100-row pagination.

Their listings use the Patients panel styling and facility summary header. Shared dashboard dialogs are constrained to the viewport with a 2rem gutter and horizontal overflow suppression.

The same directory panel treatment is applied to Members, Appointments, Specializations, and Doctor Schedules so shared spacing, borders, and hover behavior remain consistent across operational pages.

Patient details open in the viewport-level modal pattern used by appointments. Root, administrator, and doctor roles may toggle a facility-scoped full-detail response; privacy-minimized details remain the default presentation.

Expanded patient fields use the appointment modal's labeled detail-grid presentation for consistent review workflows.

The patient dialog surface uses the same modal hierarchy with an anchored top-right close control, responsive spacing, and softly contrasted detail cards.

Operational listings render explicit empty-state copy when a paginated response contains no records, keeping the table area informative rather than blank.

Appointments, Members, Specializations, and Doctor Schedules use the Patients-style facility summary header and shared panel hierarchy for consistent operational context.

Doctor Schedule cards and no-results copy are contained in a consistently padded content region below the panel header.

## Operational Patient Record Route

The facility Patients directory now opens `/admin/patients/:patientId` rather than a transient patient-detail modal. The route uses the operational shell and requires the active facility identifier. Its details and consultation endpoints each validate the caller's facility assignment, constrain appointments and clinical outcomes to that facility, and retain explicit disclosure for full demographics and outcomes. Root users may enter the operational route only through an authorized facility context; this does not weaken the separate database-wide `/root/patients/:patientId` route. No migration is required.

The facility patient timeline supports shared searchable doctor filtering and a server-applied date range, but deliberately has no facility filter because the active authorized facility defines its scope. It uses the same responsive appointment-card deck as the root record. Each recorded outcome is fetched and revealed only after that appointment's individual control is activated; the clinical-disclosure notice remains visible throughout.
