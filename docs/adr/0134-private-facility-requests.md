# ADR 0134: Private facility team requests

Status: Accepted

## Context

Medical team members need to contact facility administrators about leave, off days, scheduling conflicts, and operational updates. Public contact mail and facility-wide announcements do not provide an appropriately scoped conversation.

## Decision

Provide **Tools → Facility Requests** at `/admin/tools/facility-requests` for doctors, nurses, staff, and facility administrators. Root and patient accounts do not use this tool. The API enforces an active assignment to an active facility on every read and write; doctors additionally require an active, non-deleted doctor profile.

Senders submit a category, subject (120 characters), message (2,000 characters), and optional inclusive affected date range. Both dates must be supplied together, and the end must not precede the start. Only the sender and that facility's active administrators can read the request or its replies. Lists are paginated in groups of 20; request messages are loaded only when a conversation is selected.

Administrators reply and set Open, In review, Resolved, or Declined. A reply is required for status changes and preserved with the author, author role, resulting status, and timestamp. Senders can follow up on open/in-review requests but cannot set statuses. Administrators may reopen a closed request with an explanatory reply. Row locking serializes replies and closure checks.

Requests are operational correspondence, not leave authorization or clinical records. The form asks users to omit patient information and personal medical details. There are no attachments or patient references. Status updates never modify duty presets, calendar blocks, bookings, or consultations; administrators use the existing schedule controls and consent-based appointment-change workflow for those actions.

Explicit user notifications are written within the same transaction as request/reply changes. Notifications and realtime events contain a generic review prompt and opaque request identifier, not the subject, dates, or message. A new request without an active administrator recipient is rejected instead of silently saving an undeliverable concern. No facility-wide notification broadcast is used.

The notification inbox returns the facility identifier for facility-request notifications. The facility header validates the requested facility against current assignments, and the thread endpoint independently enforces sender or facility administrator access. Queue filters apply before pagination. Only the sender’s authorized list includes the reply preview. The calendar shortcut uses the requester’s active doctor assignment and the first affected date when available. Appointment changes remain a separate consent workflow.

## Rollout and validation

Run `pnpm api:db:migrate` before deploying the updated API. Migration `20261101160000_facility_requests` adds two tables and supporting indexes only; no existing schedules, appointments, patient records, or account rows are changed. No sample requests or credentials are seeded.

Focused tests in `apps/api/tests/integration/facility-requests.test.ts` validate input boundaries, sender isolation, active facility assignments, root/patient exclusion, administrator decisions, closed-thread handling, pagination, and notification failure rollback. Database tests use temporary tables inside rolled-back transactions with `REFERRAL_TEST_DATABASE_URL`. Build both API and web workspaces, and check the request/reply forms with the existing clinical theme and keyboard controls.
