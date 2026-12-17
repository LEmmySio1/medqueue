# ADR 0082: Deliver scoped portal updates through an SSE outbox

## Status

Accepted

## Context

Open MedQueue portals need to reflect appointment, membership, schedule, file-access, template, and root-directory changes without exposing protected records between patients, facilities, or root users. A browser notification inbox also requires durable, recipient-specific state.

## Decision

The API stores user-facing notification rows in `notifications` and invalidation-only events in `realtime_events`. A versioned database migration creates both tables and their inbox/replay indexes before the API serves notification or stream requests. Domain changes write their inbox/outbox entries transactionally. PostgreSQL `NOTIFY` carries only an event ID after commit; every API instance uses a dedicated `LISTEN` client to load and route the event. `GET /api/realtime/stream` is an authenticated SSE endpoint with heartbeat, bounded replay, server-side scope checks, cleanup on disconnect, and a 24-hour configurable outbox retention period.

Events contain only an ID, type, scope routing metadata, resource key, action, timestamp, and allowlisted invalidation keys. They do not contain patient information, appointment details, filenames, template content, or free text. Facility recipients are re-authorized against current active assignments; patient recipients match their own user ID; root recipients must be root users. The React provider de-duplicates event IDs, uses bounded jittered reconnects, closes through `AbortController` on unmount, and emits a non-disruptive invalidation or stale-data signal instead of reloading the document. Editable controls therefore remain intact, and mounted admin/root portal loaders refresh through their existing authorized paths.

The provider also exposes its connection state. While the stream is healthy, administrator and root portals rely on their automatic loader refreshes and do not show redundant list refresh controls. When the stream is disabled or reconnecting, the shared portal top bar exposes a clearly labeled manual Refresh fallback for every route, including detail and utility subpages. The fallback is user initiated, so it may reload an unsaved form; automatic invalidations never do.

Operations must set `REALTIME_ENABLED` deliberately and configure proxies to disable SSE buffering and permit heartbeat traffic. `realtime_events` is an operational delivery outbox, not an audit log.

The bell offers a recipient-only **All notifications** view backed by the same inbox rows as **Unread**. Marking items read preserves them in history. History uses an owned notification ID cursor and a deterministic created-at and ID sort. The shared bell links to supported workflows, whose existing authorization still governs access. This view stores no new copies of email, announcements, or conversations.

## Consequences

Protected pages can refresh their existing authorized loaders without copying protected data into a broadcast payload or discarding the current portal route, filters, and form state. Notification inboxes remain available after reconnecting or restarting a browser. A failed listener does not block ordinary API requests, and operators retain an explicit portal recovery action; they should monitor listener failures, active streams, reconnects, outbox backlog, delivery lag, and authorization denials without logging tokens or protected data.
