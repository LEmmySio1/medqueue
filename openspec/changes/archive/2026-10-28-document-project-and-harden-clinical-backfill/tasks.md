# Tasks

## 1. Repository evidence and documentation

- [x] 1.1 Inspect key lifecycle, ORM/raw SQL paths, migration implementation, and production packaging.
- [x] 1.2 Write the full crypto guide and source-linked capability baseline.
- [x] 1.3 Generate API route inventory and record architecture/evidence limitations.
- [x] 1.4 Add config, proposal, design, tasks, delta requirements, README links, and ADR.

## 2. Production backfill safeguards

- [x] 2.1 Validate CLI flags, prerequisites, batch bounds, target schema, and text-column layout.
- [x] 2.2 Coordinate migration sessions using an advisory lock and authenticate all envelopes before writes.
- [x] 2.3 Use bounded locked batches, SQL timeouts, interruption handling, and final verification.
- [x] 2.4 Make rotation skip active-key values and preserve resumability without plaintext rollback.

## 3. Development verification

- [x] 3.1 Test argument refusal, dry runs, encryption, idempotence, rotation, concurrency refusal, late corruption, nonpositive IDs, and interruption/resume using synthetic data.
- [x] 3.2 Run final focused API type/tests, formatting, link checks, and strict OpenSpec validation after all documentation edits.
- [x] 3.3 Review the intended diff and prepare only reviewed code/documentation for commit, excluding keys, private environment files, and unrelated changes.

## 4. Production work transferred, not completed

- [x] 4.1 Separate the unexecuted operator tasks into [rollout-production-clinical-encryption](../../rollout-production-clinical-encryption/tasks.md) without checking them off. This change now records completed development/documentation only; the active rollout preserves the original production completion boundary.
