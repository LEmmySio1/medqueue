# Operational search

## Purpose

Enforce role/category and facility scope before querying operational directories.

## Evidence

- [apps/api/src/app/services/OperationalSearch.ts](../../../apps/api/src/app/services/OperationalSearch.ts)
- [apps/api/src/app/controllers/PortalController.ts](../../../apps/api/src/app/controllers/PortalController.ts)

### Architecture decisions

- [0055-shared-modal-transitions-and-specialization-search.md](../../../docs/adr/0055-shared-modal-transitions-and-specialization-search.md)
- [0103-debounced-portal-search-and-member-role-filter.md](../../../docs/adr/0103-debounced-portal-search-and-member-role-filter.md)

## Requirements

### Requirement: Category matrix

Operational search SHALL validate categories against the explicit role-category matrix before executing queries.

#### Scenario: Unsupported category

- **WHEN** a role requests an unsupported category
- **THEN** the request is rejected

### Requirement: Facility scope

Operational search SHALL validate the active facility required by the workflow rather than accepting its ID as authorization.

#### Scenario: Unauthorized scope

- **WHEN** an unassigned user submits another facility identifier
- **THEN** the query is refused

### Requirement: Patient discovery distinction

Patient care search SHALL use its privacy-minimized discovery contract instead of operational staff-directory access.

#### Scenario: Patient operational search

- **WHEN** a patient requests an operational staff search
- **THEN** operational access is not permitted

### Requirement: Bounded inputs

Search endpoints SHALL apply their input and pagination validation.

#### Scenario: Invalid pagination

- **WHEN** a request supplies an invalid page value
- **THEN** the invalid input is rejected

### Requirement: Specialization and debounced role filtering

Specialization search SHALL use the explicit specializationOnly contract and scope its suggestions to permitted network/facility catalogs. Administrator/root requests SHALL debounce search at the shared 300 ms boundary while resetting pagination immediately, and member role filtering SHALL occur before server totals/pagination.

#### Scenario: Specialization and debounced role filtering

- **WHEN** an administrator types a query then selects a member role
- **THEN** the responsive controls send bounded debounced scoped requests and totals reflect the role predicate
