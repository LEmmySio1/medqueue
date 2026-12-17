## MODIFIED Requirements

### Requirement: External keyring

API/worker startup SHALL validate external key files and retain configured previous keys for reads. Key generation SHALL refuse replacement. The cipher SHALL expose its active key ID to the server-side migration service without exposing key material to clients or database rows.

#### Scenario: Rotation selection

- **WHEN** the migration inspects an authenticated envelope using the active key ID
- **THEN** it can skip rewriting that envelope without accessing or logging the secret key bytes

#### Scenario: Missing key

- **WHEN** a required key file is unreadable
- **THEN** startup fails without an ephemeral replacement
