# 0010: Lightweight operational presence and event logs

## Decision

Track online activity with a per-user upsert heartbeat at most once per minute, initiated by the browser every five minutes and when a tab becomes visible. Treat a user as active for ten minutes after their last heartbeat. Record successful and denied authenticated mutations asynchronously after responses complete in an append-only event log.

## Consequences

Presence never participates in login or authorization and cannot delay a normal request. Audit records are intentionally metadata-only: no request body, patient data, passwords, clinical content, or email HTML is stored. Root-only status and audit APIs support facility narrowing for logs while preserving database-wide root scope.
