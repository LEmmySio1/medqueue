# Development fixtures and seed safety

## Purpose

Record the reviewed ADR-derived contracts for development fixtures and seed safety. These decision-derived requirements are intended contracts; source links and the traceability register identify historical refinements and unresolved runtime differences.

## Evidence

### Architecture decisions

- [0007-development-directory-seeding.md](../../../docs/adr/0007-development-directory-seeding.md)
- [0028-demo-seed-account-fixtures.md](../../../docs/adr/0028-demo-seed-account-fixtures.md)
- [0029-demo-appointment-reference-length.md](../../../docs/adr/0029-demo-appointment-reference-length.md)
- [0030-uniform-seed-logging.md](../../../docs/adr/0030-uniform-seed-logging.md)
- [0045-longitudinal-development-appointment-seeding.md](../../../docs/adr/0045-longitudinal-development-appointment-seeding.md)
- [0099-seeded-notification-parity.md](../../../docs/adr/0099-seeded-notification-parity.md)
- [0113-complete-demo-appointment-and-root-presence-fixtures.md](../../../docs/adr/0113-complete-demo-appointment-and-root-presence-fixtures.md)
- [0116-clinical-intake-demo-fixtures.md](../../../docs/adr/0116-clinical-intake-demo-fixtures.md)
- [0122-network-directory-pagination-and-seed-profiles.md](../../../docs/adr/0122-network-directory-pagination-and-seed-profiles.md)
- [0133-canonical-clinician-routes-and-seed-attribution.md](../../../docs/adr/0133-canonical-clinician-routes-and-seed-attribution.md)

## Requirements

### Requirement: Synthetic directory and bounded history

Development directory/history seeds SHALL use synthetic identities and hashed demo credentials, unique bounded reference codes, valid organization/facility/doctor assignments, and independent idempotency markers. Historical appointment/outcome/vital batches SHALL be bounded and transactional; no seed SHALL log credentials or run synthetic patient fixtures in production.

#### Scenario: Synthetic directory and bounded history

- **WHEN** a contributor reruns the approved development seed
- **THEN** existing fixture markers prevent duplicate records and references still fit the database limit

### Requirement: Safe seed logging and notification parity

Seed stages SHALL use SeedLogger with uniform stage/outcome messages and sanitized failures. After committed demo memberships/appointments, notification reconciliation SHALL create only missing privacy-minimized corresponding notifications using stable resource/type/scope identity.

#### Scenario: Safe seed logging and notification parity

- **WHEN** an existing demo dataset is reseeded after notifications were absent
- **THEN** only missing notifications are created without patient text or raw database errors in logs

### Requirement: Workflow-complete intake fixtures

Demo fixtures SHALL cover every appointment lifecycle state with appropriate outcomes/vitals/cancellation metadata and same-facility operational recorder attribution. Existing demo databases SHALL receive bounded, separately marked ongoing/completed current-day intake repair fixtures without replacing prior appointments.

#### Scenario: Workflow-complete intake fixtures

- **WHEN** the development directory already exists but lacks current intake examples
- **THEN** the idempotent repair supplies valid per-facility examples with vitals and completed outcomes

### Requirement: Production baseline versus load fixtures

Production seeding SHALL run only the approved reference/template/root baseline. Heavy-load seeding SHALL be explicitly blocked in production, batch synthetic records, distribute operators and current-day clinical examples across facilities, and provision required templates. These workflows SHALL NOT claim to migrate real production patient data.

#### Scenario: Production baseline versus load fixtures

- **WHEN** heavy-load seeding is invoked with production mode
- **THEN** it refuses rather than creating synthetic operational/patient records
