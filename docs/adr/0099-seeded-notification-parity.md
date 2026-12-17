# ADR 0099: Keep seeded membership and appointment notifications aligned with application mutations

**Status:** Accepted

## Context

The development seed previously produced only one generic appointment-queue notification per facility. It did not exercise the normal notification and realtime invalidation paths for facility-member assignments or individual appointment creation.

## Decision

After the development directory and appointments are committed, the notification seed queries any seeded facility membership and appointment that lacks its corresponding notification. It emits `facility-member.created` and `appointment.created` notifications through the shared notification service, using the same facility scope, resource identifiers, invalidation keys, and privacy-minimized copy as the application mutations.

The seed derives idempotency from notification type, facility, resource type, and resource identifier. It never runs in production and does not include names, appointment details, or other clinical data in notification copy or realtime events.

## Consequences

Fresh and repaired development datasets now exercise realistic inbox and realtime behavior for every seeded membership and appointment. Rerunning the notification stage can fill only missing notifications without duplicating existing ones.
