# ADR 0135: Consistent scheduling and handoff guards

Status: Accepted

## Context

Review of the referral and scheduling features found four integration gaps: queue-in protected direct referrals but not their destination/replacement visits; handoff conflicts omitted pending reservations and midnight spillover; patient editing and staff booking rejected calculated times inside duty blocks; and the legacy administrator pending-edit endpoint bypassed availability validation.

## Decision

Use `referralVisitAccess` in the doctor queue-in mutation as well as clinical reads. Validate responsibility before updating the attending doctor, including accepted cross-facility destination bookings and accepted relocation replacements. Ordinary un-referred, un-relocated confirmed visits retain the existing facility queue workflow.

Share the `appointmentReservationOverlap` predicate between booking and same-facility handoff. Pending, confirmed, ongoing, and completed planned intervals occupy time; cancelled and referred intervals do not. Compare date-plus-time intervals rather than clock values so overlaps across midnight are detected. Exclude the source visit. Keep handoff validation inside its scheduling transaction and retain separate checks against multiple ongoing consultations. A clinical handoff need not satisfy the future-time requirement used for a new booking.

Patient pending edits and staff booking use `scheduleContainsTime`, matching the choices offered by calculated availability. The existing administrator pending-edit endpoint validates real dates and clock values within the booking horizon, acquires the schedule lock and source row lock, rechecks duty/capacity and patient/doctor overlap, and stores the target block's duration. Its role/facility/pending-state restrictions remain intact. Confirmed appointment relocation still requires patient and receiving-doctor consent through Appointment Changes; these fixes do not add approval shortcuts.

Abort superseded calendar loads and ignore their success/error/completion callbacks so a previous month, doctor filter, or facility cannot replace current schedule data. Apply the same cancellation to management-only doctor/preset loads. A linked cross-facility destination booking is described as linked rather than implying its current status is pending; patients receive a direct Appointment Changes link for recovery after cancellation. Preserve the original referral link and replacement ancestry.

## Rollout and verification

No new schema migration, seed, dependency, environment change, or historical patient-record update is required.

`apps/api/tests/integration/appointment-controller-scheduling.test.ts` invokes the actual controllers against temporary tables using Drizzle on a single test connection. Each test runs inside a rolled-back transaction; controller transactions use savepoints. It covers protected queue-in and the unchanged shared queue, interior calculated slots, administrator conflicts, invalid/unavailable times, duration recalculation, and facility/patient isolation. Referral integration tests additionally cover all reservation statuses and overlaps on either side of midnight. These cases reproduced failures before the fixes and pass afterward.

Run the focused controller/referral/relocation tests together, then the scheduling, request, calculation, and expiry suites. Run API and web TypeScript checks and review lint on the changed files. Browser checks must not create real requests, bookings, or clinical transitions merely to validate presentation.
