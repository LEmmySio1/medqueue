# Clinical field encryption

## Purpose

Protect selected clinical narratives using server-side authenticated encryption and external keys.

## Evidence

- [apps/api/src/app/services/ClinicalEncryption.ts](../../../apps/api/src/app/services/ClinicalEncryption.ts)
- [apps/api/src/database/clinicalColumn.ts](../../../apps/api/src/database/clinicalColumn.ts)
- [apps/api/src/database/migrations/schema.ts](../../../apps/api/src/database/migrations/schema.ts)
- [docs/crypto-documentation.md](../../../docs/crypto-documentation.md)

### Architecture decisions

- [0136-api-clinical-field-encryption.md](../../../docs/adr/0136-api-clinical-field-encryption.md)

## Requirements

### Requirement: Authenticated envelopes

Protected writes SHALL use AES-256-GCM, a 32-byte key, fresh 12-byte nonce, 16-byte tag, versioned envelope, and authenticated table/column context.

#### Scenario: Repeated text

- **WHEN** identical text is encrypted twice
- **THEN** different nonce-bearing envelopes decrypt to the same text

### Requirement: Explicit scope

The seven columns listed in clinicalFields SHALL be protected; nulls SHALL remain null and non-null empty strings SHALL be encrypted. Other data SHALL NOT be represented as covered.

#### Scenario: Null field

- **WHEN** a protected field is null
- **THEN** it stays null

### Requirement: External keyring

API/worker startup SHALL validate external key files and retain configured previous keys for reads. Key generation SHALL refuse replacement. The cipher SHALL expose its active key ID to the server-side migration service without exposing key material to clients or database rows.

#### Scenario: Rotation selection

- **WHEN** the migration inspects an authenticated envelope using the active key ID
- **THEN** it can skip rewriting that envelope without accessing or logging the secret key bytes

#### Scenario: Missing key

- **WHEN** a required key file is unreadable
- **THEN** startup fails without an ephemeral replacement

### Requirement: Fail-closed decryption

Malformed envelopes, unknown IDs, wrong keys, tampering, and column-context mismatch SHALL fail decryption.

#### Scenario: Moved ciphertext

- **WHEN** diagnosis ciphertext is decoded as prescription
- **THEN** authentication fails

### Requirement: Legacy and integration

Non-prefixed legacy text SHALL remain readable during rollout; ORM mappings and explicit raw/JSON helpers SHALL preserve authorized response contracts.

#### Scenario: Nested report

- **WHEN** an authorized JSON report includes encrypted outcomes
- **THEN** the protected fields are decoded before rendering

### Requirement: ADR-scoped encryption architecture

Clinical encryption SHALL retain the external file-backed AES-256-GCM architecture and explicit ORM/raw-result integration described by ADR 0136. It SHALL NOT silently expand its seven-column scope, introduce browser key access, or claim row-bound/replay protection not provided by authenticated column context.

#### Scenario: ADR-scoped encryption architecture

- **WHEN** a new consumer reads a protected clinical field
- **THEN** it preserves the existing key/version/context contract and authorizes the record before disclosure
