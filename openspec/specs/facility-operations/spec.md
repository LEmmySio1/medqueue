# Facility operations and membership

## Purpose

Provide role-gated operational workspaces and membership/appointment management.

## Evidence

- [apps/api/src/app/controllers/PortalController.ts](../../../apps/api/src/app/controllers/PortalController.ts)
- [apps/api/src/routes/ResourceRoutes.ts](../../../apps/api/src/routes/ResourceRoutes.ts)
- [apps/web/src/shared/layouts/AdminDashboardLayout.tsx](../../../apps/web/src/shared/layouts/AdminDashboardLayout.tsx)

### Architecture decisions

- [0005-facility-member-administration.md](../../../docs/adr/0005-facility-member-administration.md)
- [0006-facility-operational-views.md](../../../docs/adr/0006-facility-operational-views.md)
- [0011-doctor-facility-patient-directory-access.md](../../../docs/adr/0011-doctor-facility-patient-directory-access.md)
- [0012-dashboard-directory-search-pagination.md](../../../docs/adr/0012-dashboard-directory-search-pagination.md)
- [0013-dashboard-directory-authorization.md](../../../docs/adr/0013-dashboard-directory-authorization.md)
- [0014-facility-bulk-assignment-removal.md](../../../docs/adr/0014-facility-bulk-assignment-removal.md)
- [0019-member-management-controls.md](../../../docs/adr/0019-member-management-controls.md)
- [0021-facility-patient-directory-and-operations-dashboard.md](../../../docs/adr/0021-facility-patient-directory-and-operations-dashboard.md)
- [0022-appointment-state-machine.md](../../../docs/adr/0022-appointment-state-machine.md)
- [0034-purpose-built-role-dashboards-and-staff-appointment-creation.md](../../../docs/adr/0034-purpose-built-role-dashboards-and-staff-appointment-creation.md)
- [0047-facility-appointment-operations.md](../../../docs/adr/0047-facility-appointment-operations.md)
- [0062-appointment-list-date-ordering.md](../../../docs/adr/0062-appointment-list-date-ordering.md)
- [0091-portal-appointment-date-filtering-and-page-actions.md](../../../docs/adr/0091-portal-appointment-date-filtering-and-page-actions.md)
- [0094-appointment-follow-up-filter-and-clinical-intake-label.md](../../../docs/adr/0094-appointment-follow-up-filter-and-clinical-intake-label.md)

## Requirements

### Requirement: Active workspace

Facility operations SHALL use the required authorized active facility. The web application SHALL direct unassigned facility users to pending setup.

#### Scenario: Unassigned account

- **WHEN** a facility user has no active assignment
- **THEN** the web application presents pending account setup

### Requirement: Membership authority

Membership changes SHALL enforce their administrator/root route policy and workflow facility checks.

#### Scenario: Unauthorized mutation

- **WHEN** an ordinary operational role attempts an administrator-only membership change
- **THEN** the request is denied

### Requirement: Appointment administration

Operational appointment mutations SHALL recheck role, facility, state, and scheduling constraints before persistence.

#### Scenario: Concurrent confirmation

- **WHEN** a confirmation targets an appointment no longer pending
- **THEN** the stale transition is refused

### Requirement: Scoped dashboards

Dashboard data SHALL follow role/facility scope, and explicit overview routes SHALL precede dynamic role routes.

#### Scenario: Overview routing

- **WHEN** a caller requests a defined overview endpoint
- **THEN** the explicit overview handler is selected

### Requirement: Atomic member provisioning and assignment-only removal

Authorized member creation SHALL create or reuse the proper person/user/role and doctor-or-staff facility assignment transactionally. Bulk removal SHALL validate at most 100 selected assignments and remove only selected-facility access, preserving accounts and assignments elsewhere. Member search SHALL occur before pagination.

#### Scenario: Atomic member provisioning and assignment-only removal

- **WHEN** an administrator removes a doctor from one of two assigned facilities
- **THEN** the selected assignment changes while the account and other assignment remain

### Requirement: Reconciled directory scope

Facility patient directories SHALL require an authorized selected facility and derive their patients from nondeleted current or historical appointments there. Global patient administration SHALL remain root-only. Doctor, nurse, member, and specialization directories SHALL apply their current route role matrix and assignment checks rather than historical administrator-only restrictions.

#### Scenario: Reconciled directory scope

- **WHEN** a doctor accesses the permitted facility patient directory
- **THEN** only patients linked to appointments at the authorized facility are returned

### Requirement: Purpose-built operational dashboards

Doctor, nurse, and staff dashboards SHALL remain purpose-built views with authorized facility-wide operational metrics and role-appropriate queues. The dedicated doctor daily endpoint SHALL be governed by current facility/date/state and attending-doctor mutation checks; historical own-doctor-only or cancelled-row descriptions SHALL NOT override the current endpoint contract.

#### Scenario: Purpose-built operational dashboards

- **WHEN** an operational user opens their dashboard or daily work queue
- **THEN** the role-specific page uses the current authorized endpoint and workflow policy

### Requirement: Appointment registers and follow-up filters

Facility/root registers SHALL use the current updated-descending default and deterministic tie breakers before pagination, with validated date/visit-type filters and role-appropriate transitions. Confirmation SHALL persist its actor atomically; cancellation SHALL preserve the record. Current daily operational lists SHALL exclude unsupported lifecycle states. Specific doctor/nursing endpoint guards SHALL take precedence over historical broad role wording.

#### Scenario: Appointment registers and follow-up filters

- **WHEN** a stale transition or invalid date range is submitted
- **THEN** the API rejects it while a valid register request keeps the authorized scope and current ordering
