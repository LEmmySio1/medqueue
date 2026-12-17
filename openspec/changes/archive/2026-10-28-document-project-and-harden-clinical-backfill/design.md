# Design

## Context

Clinical narratives already use AES-256-GCM and external key files. Production has existing rows; conversion must tolerate legacy plaintext and previously encrypted values. The database also applies audit timestamp triggers. The API has ORM and raw SQL paths, while standalone bundles provide compiled migration tooling.

## Goals / Non-Goals

Goals: fail before writes for malformed arguments/layout/key envelopes; serialize migration sessions; limit transaction scope and lock waits; resume safely; verify completion; document the actual project with testable scenarios and source evidence.

Non-goals: operating the production deployment, automatic backup/restore, globally stopping database writers, row-bound encryption, or expanding protected-field scope.

## Decisions

1. Use a dedicated `clinical-backfill.ts` service and a thin CLI. The service is directly testable with a synthetic database; the CLI owns environment/key loading and sanitized terminal output.
2. Require `--maintenance-confirmed` and `--backup-confirmed` with `--apply`. Acknowledgements deliberately require operator intent but cannot verify the external actions.
3. Hold a session advisory lock across preflight/apply/verification. This coordinates copies of the tool; applications must still be stopped. Use direct PostgreSQL or session pooling, not transaction pooling.
4. Resolve and fully qualify `current_schema()` after validating the allowlisted table/column types. Scan with keyset pagination including nonpositive IDs instead of assuming IDs begin at one.
5. Authenticate the entire dataset before starting writes. Reauthenticate locked rows while applying and commit bounded batches independently. Use 5-second lock and 30-second statement timeouts.
6. Expose the configured active key ID as cipher metadata. Rotation skips already-active envelopes; no on-disk format or response changes are introduced.
7. Handle graceful stop requests between batches and run a complete final verification before success. Do not add a plaintext rollback command.
8. Record implemented capabilities in main OpenSpec specs. Keep pending production actions in this active change rather than inventing an archived deployment completion.

## Risks / Trade-offs

- Multiple scans add database reads and maintenance time in exchange for stronger preflight/completion evidence.
- In-place updates advance `updated_at` and increase ciphertext/WAL/storage size. Existing timestamp triggers stay enabled.
- A late database failure leaves earlier batches committed; forward resumption is the supported strategy. Backup restoration requires an explicit recovery boundary.
- Preflight cannot prevent an outdated application from writing later. Maintenance remains a human/deployment responsibility.
- File keys are operator-managed and cached per process. All instances need the matching keyring and coordinated restart.
- Structural spec validation does not prove application correctness, production migration completion, or backup restoreability.

## Migration Plan

Provision persistent recoverable key files; rehearse a protected database restore; stop all writers; verify target environment/schema; run dry preflight; apply with both acknowledgements; run independent verification; start updated API and worker together. For interrupted runs, keep keys and maintenance intact, resolve the error, and rerun. Do not run older plaintext-only code against encrypted rows.

See [the production runbook](../../../../docs/crypto-documentation.md#11-safe-production-migration-for-existing-data). No production execution is part of the completed development checks.

## Open Questions

Operators must choose the maintenance window, backup/recovery location, production database/schema, persistent key path/IDs, and service identities. Separately resolve the documented expiry-policy discrepancy. None of these values should be entered into a committed spec as a secret or patient-data example.
