# ADR 0137: Production-safe clinical encryption backfill

Date: 2026-10-28

## Context

ADR 0136 introduced clinical narrative encryption and a resumable batched backfill. Existing production data requires stronger operator prerequisites and evidence that unknown keys/corruption will be found before any write phase. Concurrent migrations, lock waits, interrupted runs, and repeated rotation need explicit handling.

## Decision

Keep dry-run as the default. Require `--apply --maintenance-confirmed --backup-confirmed` for write mode; reject unknown flags and batch sizes outside 1–500 before connection. The acknowledgements do not create backups or stop writers.

Use a single PostgreSQL session with a migration advisory lock; freeze/fully qualify `current_schema()` and validate allowlisted layouts and single-column integer `id` primary keys. Authenticate the entire scoped dataset before writes. Reauthenticate row-locked keyset batches, include nonpositive IDs and soft-deleted rows, and enforce 5-second lock and 30-second statement timeouts. Commit batches independently and handle graceful interruption between batches. Require a full successful post-write verification. Rotation skips active-key envelopes.

Keep operator output sanitized and provide no automatic plaintext rollback. Document protected backup/key recovery, direct/session-pooled connection requirements, maintenance, resumability, audit timestamp effects, forward recovery, and coordinated API/worker startup in [the crypto guide](../crypto-documentation.md).

## Consequences and validation

The migration performs multiple scans, trading read load/maintenance duration for full preflight and completion evidence. Earlier commits survive later failures; reruns with the same keyring resume safely. Advisory locks only coordinate this tool, so operators must stop outdated writers. Database timestamp triggers remain enabled and ciphertext/WAL size increases must be planned.

Focused tests cover prerequisite refusal, multi-batch conversion, idempotence, key rotation, competing-run refusal, later-table corruption before earlier writes, nonpositive IDs, and interruption/resume using a synthetic isolated schema. No production write migration or production build is required to verify the implementation.

The project OpenSpec baseline and active change package record these contracts. Production rollout remains an explicitly pending operator task; main specifications are not a deployment-completion record.
