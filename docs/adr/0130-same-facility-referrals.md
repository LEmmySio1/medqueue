# ADR 0130: Same-facility referral and appointment handoff

## Decision

Add participant-scoped referrals for an existing confirmed/ongoing appointment. The receiving doctor may review selected information before patient approval, as requested by the product owner. Both doctor and patient must accept before responsibility changes. Keep the original appointment, patient, facility, and slot; replace the current responsible doctor only during an atomic handoff.

Use four additive tables for referrals, private file links, immutable outgoing outcome snapshots, and action history. Reuse users, person, doctors, assignments, appointments, vitals, managed upload validation, and notification storage. File links grant no generic file permissions; every download checks current referral participant authorization. No API grants cross-facility access. Sender-provided history and medication summaries minimize disclosure; full histories are not copied wholesale. Optional historical vitals are facility-scoped and bounded. Notifications contain no clinical information.

## Concurrency and authorship

Serialize decisions on the appointment and referral; take the same receiving-doctor advisory lock used by queue-in before appointment locks. Recheck active assignments, current patient/facility and current doctor inside the transaction. Conflicting visits block handoff. Serialize consultation saves on the appointment row so the outgoing doctor cannot write after transfer. Archive the outgoing working outcome before resetting it; the receiver records their own notes. Preserve archive attribution and original note timestamps. Completed historical visits remain unchanged. A referral-specific guard prevents another doctor from queueing into an accepted handoff's confirmed visit.

## Deployment and verification

Deploy the additive SQL before the API/web changes. Never baseline old migrations merely to bypass conflicts. Test both approval orders, unrelated actors, cross-facility destinations, stale visits, duplicate referrals, private documents, refusal, ongoing-visit conflicts, and note preservation against synthetic temporary PostgreSQL tables. Roll back all test fixtures. Referrals are surfaced in doctor/patient navigation and appointment details. Scope is limited to same-facility care; scheduling a new visit and structured laboratory reporting are excluded.

## Portal layout boundary

Doctor referrals render directly inside the administrator shell supplied by RoleProtected. Patient referrals use PatientOnlyReferrals and one PatientDashboardLayout, including the normal profile-completion guard. Do not wrap referral pages in a second dashboard: nested viewport-height shells create duplicate scrollbars and restrict content to an inner pane.

## Submission feedback and platform compatibility

Keep submission feedback beside the send control so failure and success remain visible on long referral forms. Display success only after API confirmation, retain input on failure, and announce feedback accessibly. Normalize stored path separators when checking managed-file attachment eligibility; Windows uploads use backslashes while POSIX uploads use slashes. Existing stored paths and file ownership/privacy checks remain intact.

## Live responsibility versus historical attribution

Completed handoffs remove the visit from the sender's live appointment lists and deny their access to the receiving doctor's live detail record. Keep the sender's original selected disclosure and archived notes through participant-scoped referral history. Derive referral confirmation from the most recent completed handoff, retaining the original booking confirmed_by_id without backfilling or rewriting it. Preserve existing facility-scoped operational access for non-doctor roles.
Apply the same live-access filter to consultation histories, outcome retrieval and care-record exports to keep read-only sender history separate from the receiving doctor's later clinical work.

## Cross-facility extension

ADR 0131 extends participant-scoped review to other facilities. The same-facility takeover rules above remain unchanged. Cross-facility acceptance preserves the source visit and requires a separate patient booking.

ADR 0135 extends the existing queue-in guard to linked destination and replacement visits, and makes handoff conflict checks include pending reservations and date-aware midnight overlaps.

The Referrals workspace hides cancelled and declined records by default and exposes their summaries on request. Closing a referral removes its clinical details and document controls from the workspace while retaining the underlying referral record.

The referral form shares the current visit’s recorded vitals. The API still accepts explicit requests for previous vitals, and existing referral snapshots retain the historical vitals that were shared.
