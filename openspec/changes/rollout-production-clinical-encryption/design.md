# Production execution design

## Context

The deployed database already has records. The current implementation supports legacy plaintext reads, external file keys, complete preflight, serialized migration sessions, bounded commits, safe reruns, and final verification. Source implementation is not proof that the running release contains those safeguards.

## Goals / Non-Goals

Deploy and verify the existing contracts safely, preserve recovery material, and keep an explicit production completion boundary. Do not change encrypted-field scope, introduce cloud key services, claim an automatic backup, or silently restore plaintext after authentication failure.

## Decisions

Use a reviewed new runtime bundle and the existing production runbook. Keep keys persistent outside replaceable artifacts, verify an isolated database/key restore, stop outdated writers, use a direct/session-pooled connection, dry-run first, apply only with maintenance/backup acknowledgements, independently verify zero remaining candidates, and start updated API/worker versions together.

## Risks / Trade-offs

In-place updates advance audit timestamps and generate WAL/storage load. Earlier committed batches survive interruption; forward resumption is preferred. A restore may discard later writes and needs an explicit operator-approved recovery point. The tool cannot enforce stopped application writers or prove external backups exist.

## Migration Plan

Follow [the production runbook](../../../docs/crypto-documentation.md#11-safe-production-migration-for-existing-data). Store private deployment/backup evidence outside Git; record only non-sensitive completion references. Keep all tasks pending until actual operator evidence exists.

## Open Questions

Approved release, maintenance window, connection/schema, service identities, production key IDs/paths, recovery copy/backup location, and cutover acceptance remain operator decisions.
