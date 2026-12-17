# Realtime invalidation and notifications

## Purpose

Notify permitted audiences without embedding sensitive clinical payloads.

## Evidence

- [apps/api/src/app/services/RealtimeEventService.ts](../../../apps/api/src/app/services/RealtimeEventService.ts)
- [apps/api/src/app/services/NotificationService.ts](../../../apps/api/src/app/services/NotificationService.ts)
- [apps/api/src/app/controllers/RealtimeController.ts](../../../apps/api/src/app/controllers/RealtimeController.ts)

### Architecture decisions

- [0082-realtime-sse-notification-outbox.md](../../../docs/adr/0082-realtime-sse-notification-outbox.md)

## Requirements

### Requirement: Transactional outbox

Realtime recording SHALL persist the event inside the caller transaction and use PostgreSQL commit-time NOTIFY behavior.

#### Scenario: Rollback

- **WHEN** a transaction containing an event rolls back
- **THEN** the event is not delivered as a committed mutation

### Requirement: Audience enforcement

Stream/replay SHALL enforce user, patient, facility, and root scope, including required current facility membership checks.

#### Scenario: Unrelated recipient

- **WHEN** an event belongs to another patient
- **THEN** the subscriber does not receive it

### Requirement: Minimal invalidation

Realtime payloads SHALL carry approved resource identifiers and invalidation keys rather than clinical narratives, credentials, or raw request bodies.

#### Scenario: Clinical update

- **WHEN** a consultation changes
- **THEN** the event invalidates the resource without embedding diagnosis text

### Requirement: Owned notifications

Notification listing and read acknowledgements SHALL operate on the authenticated recipient records.

#### Scenario: Mark read

- **WHEN** a user acknowledges a notification
- **THEN** only a notification owned by that recipient is affected

### Requirement: Bounded replay

Replay and cleanup SHALL use configured bounds/retention rather than an unbounded history.

#### Scenario: Reconnect

- **WHEN** an eligible client reconnects with replay context
- **THEN** only the bounded authorized window is returned

### Requirement: Commit-scoped SSE replay and privacy

Notification and outbox records SHALL be written transactionally; PostgreSQL NOTIFY SHALL carry only the committed event ID. SSE SHALL heartbeat, bound replay/retention, reauthorize facility audiences, deduplicate on the client, use bounded jittered reconnects, and clean up connections. No clinical text or file/template content SHALL be embedded in invalidation events.

#### Scenario: Commit-scoped SSE replay and privacy

- **WHEN** a mutation rolls back while another client reconnects
- **THEN** no rolled-back event is published and replay remains bounded/authorized
