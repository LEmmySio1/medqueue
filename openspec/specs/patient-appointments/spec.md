# Patient appointment management

## Purpose

Provide owned appointment booking, tracking, pending edits, and cancellation.

## Evidence

- [apps/api/src/app/controllers/PortalController.ts](../../../apps/api/src/app/controllers/PortalController.ts)
- [apps/api/src/app/services/AppointmentComplaint.ts](../../../apps/api/src/app/services/AppointmentComplaint.ts)
- [apps/web/src/pages/patient/PatientAppointments.tsx](../../../apps/web/src/pages/patient/PatientAppointments.tsx)

### Architecture decisions

- [0012-appointment-detail-routes.md](../../../docs/adr/0012-appointment-detail-routes.md)
- [0070-patient-booking-modal-and-follow-up-visibility.md](../../../docs/adr/0070-patient-booking-modal-and-follow-up-visibility.md)
- [0072-patient-appointment-status-table.md](../../../docs/adr/0072-patient-appointment-status-table.md)
- [0090-appointment-register-updated-sorting.md](../../../docs/adr/0090-appointment-register-updated-sorting.md)
- [0111-patient-appointment-list-filter.md](../../../docs/adr/0111-patient-appointment-list-filter.md)
- [0112-patient-outcomes-workspace.md](../../../docs/adr/0112-patient-outcomes-workspace.md)
- [0117-patient-detail-workspace-consistency.md](../../../docs/adr/0117-patient-detail-workspace-consistency.md)
- [0118-patient-appointment-register-focus.md](../../../docs/adr/0118-patient-appointment-register-focus.md)

## Requirements

### Requirement: Owned reads

Patient lists/details SHALL return only the authenticated patient appointments with allowed outcomes when present.

#### Scenario: Foreign appointment

- **WHEN** a patient requests another patient appointment
- **THEN** the record is not disclosed

### Requirement: Booking validation

Booking SHALL validate facility, clinician, scheduling, optional boolean follow-up state, and complaint text.

#### Scenario: Invalid follow-up

- **WHEN** a booking includes a non-boolean isFollowup
- **THEN** the input is rejected

### Requirement: Pending edits

Patient edits SHALL require an owned pending appointment and recheck scheduling constraints.

#### Scenario: Stale edit

- **WHEN** an appointment becomes confirmed before an edit executes
- **THEN** the pending-only mutation is refused

### Requirement: Cancellation history

Cancellation SHALL preserve eligible appointment records and persist state, reason, and timestamp.

#### Scenario: Completed appointment

- **WHEN** a patient tries to cancel a completed visit
- **THEN** the invalid transition is refused

### Requirement: Route-owned records and schedule handoff

Patient appointment details SHALL be addressed by the patient-owned reference code, while facility/root routes use authorized appointment IDs. Patient booking SHALL use the shared modal and eligible facility/doctor/schedule handoff; the selected schedule SHALL supply submitted date/time instead of unrelated free-entry fields. Public discovery SHALL NOT offer private booking controls.

#### Scenario: Route-owned records and schedule handoff

- **WHEN** a patient selects a facility-specific doctor result for booking
- **THEN** the modal preselects the permitted facility/doctor and derives timing from an available schedule

### Requirement: Current patient registers and completed outcomes

The current patient appointment register SHALL use a single list with an All statuses filter and ascending scheduled date/time, superseding historical status-tab and updated-descending patient defaults. The outcomes register SHALL include completed owned appointments only, with concern/clinical text available on the owned detail view rather than extra register columns. Detail views SHALL keep the shared clinical workspace and outcome-first hierarchy.

#### Scenario: Current patient registers and completed outcomes

- **WHEN** a patient filters appointments or opens a completed outcome
- **THEN** the current single-list presentation preserves ownership and the detail provides the authorized clinical content
