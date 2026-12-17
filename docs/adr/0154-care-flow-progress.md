# Care flow progress and schedule review

## Decision

Extend the existing appointment, referral, dashboard, and schedule screens rather than introducing parallel task or workflow tables. Keep the existing appointment statuses and role permissions.

- Reception arrival is a separate `arrived_at` timestamp and `arrived_by_id` recorder on appointments. Active facility administrators, staff, and nurses can mark today's confirmed visits arrived through `POST /api/admin/appointments/:appointmentId/arrival`. Repeated requests retain the first timestamp and recorder. Pending, future, completed, deleted, inactive-facility, and unauthorized visits cannot be marked arrived. Arrival does not start a consultation or confirm a booking.
- Arrival and intake updates write privacy-safe queue invalidations in the same transaction. Failure to record an invalidation rolls the operation back. Existing operational audit logging identifies arrival separately from booking creation and correctly categorizes weekly preset edits.
- Clinical Intake filters distinguish arrival not recorded, arrived awaiting intake, and ready for doctor. Readiness requires both arrival and a recorded vitals row; historical vitals are not proof of arrival. The doctor retains responsibility for assessing clinical readiness and starting consultation. No new prerequisite blocks urgent or existing consultation workflows.
- Facility dashboard action cards reuse the existing metrics request and count today's pending visits, arrived visits awaiting intake, and arrived visits with intake recorded. Existing patient visit decisions, doctor pending decisions, root monitoring, and pending-appointment alerts remain in place. No duplicated task service or polling endpoint is introduced.
- Patient and authorized facility appointment details show stored request, arrival, intake, consultation, and cancellation timestamps. Missing historical events, including confirmation times, are not fabricated from `updated_at`. Clinical details retain the existing access boundaries.
- Referral lists state the next outstanding approval or booking step. A linked destination appointment is not represented as confirmed; the existing destination booking and two-party relocation flows remain authoritative.
- Editing weekly duty requires a review of current and proposed weekdays/hours and the effective date before saving. Existing bookings remain at their original times. Shared server validation still rejects conflicts atomically.
- Facility switching retains its confirmation but removes the artificial random delay. Superseded clinical queue requests are aborted and late responses from another facility are ignored. Dashboard errors offer retry; intake searches offer clear filters. Existing shared dialogs, buttons, keyboard focus, and responsive layouts are reused.

## Existing safeguards retained

Two-party appointment changes already preserve the original booking until final approval. Existing booking locks, duplicate/conflict checks, participant-scoped referrals, notification links, facility assignments, and redacted root audit history remain authoritative. This change adds no sample accounts, appointments, clinical data, or embedded fixtures to application code.

## Rollout and verification

Back up before applying `20261122090000_appointment_arrival` through the normal API migration command. The additive migration can be replayed safely and leaves existing arrival values null. Apply it before activating the updated API. No reset, seed, or historical backfill is needed.

Controller regression tests use rolled-back temporary records in a disposable database. They cover facility boundaries, same-day/status eligibility, repeated submissions, failed-outbox rollback, migration replay, and readiness counts alongside existing booking/consultation regressions. Presentation tests cover arrival inference and referral next-step labels.

Referral booking may preselect the source visit's time only if the receiving doctor offers the same slot. Booking still requires the patient's submission and the existing transactional availability check. Authorized facility users reviewing a session closure can open the existing appointment-change workflow for eligible visits.

The doctor transition workflow owns start and completion. Facility operations record arrival and intake. A nurse profile attributes readings by recorder and facility.

Queue feedback presents consultation prerequisites and confirms intake saves in the existing workspaces. The root calendar exposes a retry when schedule retrieval fails.
