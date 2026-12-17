# Deployment and data operations

## Purpose

Align environments, manage file keys, and separate production maintenance from disposable data tooling.

## Evidence

- [package.json](../../../package.json)
- [compose.yaml](../../../compose.yaml)
- [scripts/bundle-production.mjs](../../../scripts/bundle-production.mjs)
- [apps/api/src/app/services/AppointmentExpiryWorker.ts](../../../apps/api/src/app/services/AppointmentExpiryWorker.ts)
- [apps/api/src/database/production-seeder.ts](../../../apps/api/src/database/production-seeder.ts)

### Architecture decisions

- [0066-standalone-appointment-expiry-worker.md](../../../docs/adr/0066-standalone-appointment-expiry-worker.md)
- [0098-disposable-local-database-truncation.md](../../../docs/adr/0098-disposable-local-database-truncation.md)

## Requirements

### Requirement: Runtime alignment

Contributor setup SHALL use Node.js 22+ and pnpm, with aligned API/browser origins, proxy trust, and HTTPS production configuration.

#### Scenario: Local setup

- **WHEN** documented defaults are used
- **THEN** browser requests target the matching API origin

### Requirement: Production file keys

Standalone bundles SHALL include key-generation/backfill commands and a deployment environment example for ./secrets/crypto.txt while excluding real keys/private environment files. Existing production data conversion SHALL use the documented backup, maintenance, preflight, apply, verification, and coordinated restart procedure without requiring AWS.

#### Scenario: Existing production database

- **WHEN** an operator adopts encryption for an existing production database
- **THEN** the bundled dry-run command can assess the dataset before an explicitly acknowledged write conversion

#### Scenario: Production setup

- **WHEN** the bundled keygen command runs
- **THEN** it creates a deployment-local key without AWS or overwriting an existing file

### Requirement: Safe data tools

Production baseline seeding/migrations SHALL remain distinct from destructive disposable-development truncation and synthetic seeding.

#### Scenario: Production seed

- **WHEN** the production baseline command runs
- **THEN** it does not create synthetic patient fixtures

### Requirement: Database timestamps

Tables with the installed updated_at trigger SHALL receive authoritative timestamps on raw/ORM/backfill updates.

#### Scenario: Backfill write

- **WHEN** a triggered row is encrypted in place
- **THEN** the database advances updated_at

### Requirement: Independent expiry worker

The worker SHALL run independently with validated TIMEZONE/interval configuration, lock eligible rows, and encrypt cancellation reasons. Its current predicate selects nondeleted pending/confirmed dates before today.

#### Scenario: Old active visit

- **WHEN** an eligible date precedes today in the worker calendar
- **THEN** the supported automatic cancellation is applied

### Requirement: Focused checks

Contributor validation SHALL use focused tests/type checks/formatting and SHALL exclude production builds while that repository rule remains active.

#### Scenario: Validation

- **WHEN** a documentation/backfill change is checked
- **THEN** focused checks run without a production build

### Requirement: Expiry calendar and disposable reset boundaries

The independent expiry worker SHALL use its validated calendar and before-today predicate with atomic skip-locked processing, rather than treating a historical calendar description as authority to change eligibility. Destructive truncation SHALL be restricted to approved disposable databases; current package scripts SHALL define whether schema migration is chained after the low-level reset.

#### Scenario: Expiry calendar and disposable reset boundaries

- **WHEN** a contributor uses disposable reset or configures worker time
- **THEN** the destructive scope and actual command chain remain explicit without applying development reset to production

### Requirement: Production PostgreSQL LAN readiness

The Linux production PostgreSQL cluster SHALL start after network-online readiness
using an enabled wait-online service, retain loopback access, and restrict LAN
connections to the configured subnet using TLS and SCRAM authentication. Operators
SHALL maintain stable addressing and document certificate verification and restart
impact. PostgreSQL SHALL NOT be exposed through the public tunnel.

#### Scenario: LAN database availability

- **WHEN** the cluster starts with the configured LAN address available
- **THEN** local API access and authenticated TLS access on that LAN address are available
- **AND** unencrypted LAN connections and addresses outside the configured subnet are rejected
