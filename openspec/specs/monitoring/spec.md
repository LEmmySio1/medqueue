# Monitoring and audit privacy

## Purpose

Expose minimal health and privileged operational diagnostics.

## Evidence

- [apps/api/src/app/services/OperationalMonitoring.ts](../../../apps/api/src/app/services/OperationalMonitoring.ts)
- [apps/api/src/app/controllers/MonitoringController.ts](../../../apps/api/src/app/controllers/MonitoringController.ts)
- [apps/api/src/index.ts](../../../apps/api/src/index.ts)

### Architecture decisions

- [0104-root-event-log-workspace-presentation.md](../../../docs/adr/0104-root-event-log-workspace-presentation.md)
- [0105-curated-event-logs-and-template-editors.md](../../../docs/adr/0105-curated-event-logs-and-template-editors.md)
- [0113-complete-demo-appointment-and-root-presence-fixtures.md](../../../docs/adr/0113-complete-demo-appointment-and-root-presence-fixtures.md)
- [0114-optional-event-log-date-filters.md](../../../docs/adr/0114-optional-event-log-date-filters.md)
- [0134-root-event-log-detail-inspection.md](../../../docs/adr/0134-root-event-log-detail-inspection.md)

## Requirements

### Requirement: Minimal liveness

GET /api/health SHALL return a minimal non-cacheable status without querying patient persistence or returning configuration.

#### Scenario: Public health

- **WHEN** a visitor requests API liveness
- **THEN** the minimal service status is returned

### Requirement: Root tools

System status, event-log review, and operational mail endpoints SHALL enforce their root-only route policies.

#### Scenario: Non-root diagnostics

- **WHEN** an administrator requests root event logs
- **THEN** the route refuses access

### Requirement: Allowlisted audit

Audit metadata SHALL retain approved scalar identifiers/filters and exclude credentials, clinical free text, file bodies, and search text.

#### Scenario: Sensitive mutation

- **WHEN** a mutation includes clinical text
- **THEN** its audit metadata omits that text

### Requirement: Sanitized failures

Unexpected API failures SHALL use generic responses and the sanitized error boundary rather than expose raw SQL errors/parameters.

#### Scenario: Database failure

- **WHEN** an unexpected database error occurs
- **THEN** the API response does not disclose its raw details

### Requirement: Curated cursor audit and optional filters

Root audit review SHALL use the bounded successful-event catalog and scalar metadata allowlist, omitting clinical text, credentials, search text, and file content. Optional predicates SHALL be built only for supplied valid filters; end dates SHALL use the exclusive next-day boundary. Cursor batches SHALL descend by immutable event ID and the thirty-day preset SHALL use the configured portal timezone.

#### Scenario: Curated cursor audit and optional filters

- **WHEN** root filters audit events with a blank optional date and loads another batch
- **THEN** no invalid date cast is constructed and the cursor preserves stable privacy-bounded order

### Requirement: Root presence and system diagnostics

Root system status SHALL show heartbeat-derived presence including root users, followed by the supported account/capacity/disk/RAM diagnostics. Metrics SHALL reflect the documented application/storage boundaries and SHALL NOT expose patient content or raw database errors.

#### Scenario: Root presence and system diagnostics

- **WHEN** root opens system status
- **THEN** the operational summary includes root presence without adding patient details
