## MODIFIED Requirements

### Requirement: Explicit write prerequisites

The CLI SHALL default to dry run and require --apply, --maintenance-confirmed, and --backup-confirmed together for writes. Unknown flags and invalid batch sizes SHALL fail before database connection.

#### Scenario: Missing prerequisite

- **WHEN** --apply is supplied without both acknowledgements
- **THEN** write mode is refused

### Requirement: Exclusive validated target

The backfill SHALL hold its session advisory lock, freeze current_schema(), and validate table layouts before scanning.

#### Scenario: Concurrent migration

- **WHEN** another session holds the backfill lock
- **THEN** the new run refuses without changing clinical rows

### Requirement: Full preflight

Every existing envelope in the scoped dataset SHALL authenticate before the run enters its write phase.

#### Scenario: Late corruption

- **WHEN** a last-table envelope is corrupt while an earlier table has plaintext
- **THEN** the earlier plaintext is not changed

### Requirement: Bounded resumable batches

Apply SHALL lock ordered batches, bind values, include nonpositive IDs and soft-deleted rows, and use 5-second lock/30-second statement timeouts.

#### Scenario: Interruption

- **WHEN** a stop is requested after a committed batch
- **THEN** the run stops between batches and can resume with the same keys

### Requirement: Idempotent rotation

Reruns SHALL authenticate/skip valid ciphertext, and rotation SHALL rewrite legacy/old-key values while skipping active-key envelopes.

#### Scenario: Repeated rotation

- **WHEN** rotation already completed with the active key
- **THEN** zero values need rewriting

### Requirement: Final verification

Successful apply SHALL rescan and require zero candidates. Failures SHALL preserve earlier commits and roll back the failing uncommitted transaction.

#### Scenario: Remaining plaintext

- **WHEN** post-write verification finds legacy candidates
- **THEN** the command fails and maintenance remains required

### Requirement: Sanitized output

Backfill output SHALL show phase/count information without patient text, keys, ciphertext, or raw SQL parameters.

#### Scenario: Authentication error

- **WHEN** a record cannot authenticate
- **THEN** the message contains no stored clinical value
