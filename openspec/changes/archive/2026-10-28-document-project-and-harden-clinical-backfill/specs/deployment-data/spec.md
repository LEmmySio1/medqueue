## MODIFIED Requirements

### Requirement: Production file keys

Standalone bundles SHALL include key-generation/backfill commands and a deployment environment example for ./secrets/crypto.txt while excluding real keys/private environment files. Existing production data conversion SHALL use the documented backup, maintenance, preflight, apply, verification, and coordinated restart procedure without requiring AWS.

#### Scenario: Existing production database

- **WHEN** an operator adopts encryption for an existing production database
- **THEN** the bundled dry-run command can assess the dataset before an explicitly acknowledged write conversion

#### Scenario: Production setup

- **WHEN** the bundled keygen command runs
- **THEN** it creates a deployment-local key without AWS or overwriting an existing file
