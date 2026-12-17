# Doctor scheduling and availability

## Purpose

Coordinate facility schedules, availability, and optional supporting nurse assignments.

## Evidence

- [apps/api/src/app/controllers/PortalController.ts](../../../apps/api/src/app/controllers/PortalController.ts)
- [apps/api/src/app/controllers/RootPortalController.ts](../../../apps/api/src/app/controllers/RootPortalController.ts)
- [apps/api/src/database/migrations/schema.ts](../../../apps/api/src/database/migrations/schema.ts)

### Architecture decisions

- [0126-doctor-schedule-nurse-pairing.md](../../../docs/adr/0126-doctor-schedule-nurse-pairing.md)

## Requirements

### Requirement: Schedule scope

Facility schedule endpoints SHALL enforce role/facility access; root schedule reads SHALL remain database-wide.

#### Scenario: Foreign facility

- **WHEN** staff request an unauthorized facility schedule
- **THEN** the request is refused

### Requirement: Validated scheduling

Schedule mutations SHALL validate clinician/facility, dates/times, and capacity using the existing workflow rules.

#### Scenario: Invalid input

- **WHEN** a schedule mutation contains invalid required scheduling data
- **THEN** the mutation is rejected

### Requirement: Supporting nurse

An optional paired nurse SHALL be an active eligible facility-assigned account. Pairing SHALL NOT grant attending-doctor authority.

#### Scenario: Nurse pairing

- **WHEN** an eligible nurse is paired to a schedule
- **THEN** the pairing does not change consultation ownership

### Requirement: Availability

Availability endpoints SHALL return eligible scheduling information under the permitted discovery contract.

#### Scenario: Care discovery

- **WHEN** a patient requests available schedules
- **THEN** the API returns permitted availability

### Requirement: Optional supporting nurse eligibility

Schedule nurse pairing SHALL be nullable for existing/unpaired sessions and reference an active nurse-role account assigned to the same facility. Facility creation SHALL validate that eligibility and root details SHALL show the pairing read-only without active-facility context.

#### Scenario: Optional supporting nurse eligibility

- **WHEN** a caller selects a nurse from another facility
- **THEN** the assignment is rejected instead of granting the nurse consultation ownership
