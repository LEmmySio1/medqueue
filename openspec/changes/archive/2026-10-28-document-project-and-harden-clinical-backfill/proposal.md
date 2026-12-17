# Project specifications and production-safe clinical backfill

## Why

The project needs a maintainable OpenSpec baseline and an end-to-end explanation of clinical encryption. Existing production records also need conversion without assuming a fresh database. The initial batched backfill lacked full-dataset preflight, concurrent-run coordination, explicit maintenance/backup acknowledgements, and final verification.

## What Changes

- Document cryptographic reasons, scope, methodology, implementation paths, limitations, development/production file-key setup, backup, migration, rotation, and recovery.
- Establish 20 capability specifications, architecture/evidence references, API route inventory, and the standard proposal/design/tasks/specs workflow.
- Harden the backfill with argument/schema validation, a session advisory lock, complete authentication preflight, configurable bounded batches, timeouts, interruption handling, idempotent rotation, and final verification.
- Require both maintenance and backup acknowledgements before any write-mode run. This is an operator prerequisite, not an automatic backup or service shutdown.

## Capabilities

### New Capabilities

None outside the newly established documentation baseline. The clinical-backfill baseline already exists in main specs.

### Modified Capabilities

- `clinical-backfill`: production safety requirements and pending operational rollout for existing-data conversion.

- `clinical-encryption`: expose the active key identifier to support idempotent rotation while retaining the envelope format and public API responses.
- `deployment-data`: document existing-production conversion separately from code deployment and fresh database setup.

The other main specs establish a documentation baseline for existing implemented capabilities; this change does not implement all those product features anew. Main specs already contain the reviewed target contracts, so later synchronization must avoid duplicate additions.

## Impact

Affected code: clinical cipher metadata, migration entry point/service, and focused backfill tests. Affected docs: encryption guide, root/API READMEs, ADR, and OpenSpec tree. No database type/column migration or dependency change is needed. Existing automation that passes only `--apply` must add the two prerequisite flags after meeting them. Production remains unmodified by this development task.

## Non-goals

Encrypting more columns/files, changing authorization or clinical workflow rules, adding AWS/KMS, implementing automatic backups, running a production backfill, or resolving unrelated CORS/expiry-policy differences.
