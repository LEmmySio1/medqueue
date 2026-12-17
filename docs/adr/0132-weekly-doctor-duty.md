# ADR 0132: Ongoing weekly doctor duty presets

Status: Accepted

## Decision

Facility administrators/staff can publish weekly doctor duty until stopped, with chosen weekdays, multiple same-day time blocks, and capacity per block. Preserve one-off calendar entry and the optional nurse assigned to the facility. Store the nurse on the preset so each generated occurrence retains the pairing. Accept any valid HH:mm clock value without office-hour caps; reject empty/reversed/overlapping blocks.

Persist presets separately and materialize ordinary schedule rows for a rolling 366-day window, extending through future dates requested by calendar or booking. This reuses existing patient and staff booking, reporting, and appointment references rather than introducing virtual schedule identifiers. Root schedule reads refresh all active presets without active-facility context. Active facility, doctor, user, and doctor assignment are required for publication.

Keep a generated-through watermark under the existing schedule ID allocation advisory lock. Repeated reads do not duplicate slots, and deleting one occurrence becomes a durable exception because earlier dates are never regenerated. Reject overlapping active patterns across facilities, and reject existing dated overlaps on creation. Later publication yields to existing dated sessions.

Stopping a preset retains today's slots, booked sessions and historical rows; remove only future unbooked availability. Individual removal also preserves bookings. Patient creation, patient rescheduling and staff booking acquire the same lock and recheck the selected slot before mutation so a stale form cannot book a removed slot. The new preset endpoints retain existing role and active facility checks.

## Rollout

Apply migrations 20261101100000_weekly_doctor_schedules and 20261109120000_weekly_schedule_nurse_pairing before deploying the API and web. The additive migration creates presets and adds a nullable schedule reference plus indexes. No historical schedule is converted, deleted, reset or reseeded. Existing one-off schedules continue working. No background worker is required: normal reads maintain published availability.

## Verification

Pure validation tests cover unrestricted times, invalid dates/clocks, multiple weekdays and split shifts. PostgreSQL integration tests use rolled-back temporary tables to verify publication, idempotency, extension, off-day preservation, assignment checks, overlap rejection, and stopping with booked sessions preserved.

## Single-date split sessions

The blocks contract also applies to one-off dates. Preserve legacy timeIn/timeOut requests, and prefer an explicit blocks array when supplied. Validate all blocks and existing conflicts before inserting the complete batch in one transaction.

## Doctor schedule visibility

Reuse the calendar for a read-only doctor My Schedule view at the active facility. Allow doctors only on the schedule GET route and constrain returned sessions through the authenticated doctor user, in addition to facility assignment checks. Hide management controls and avoid management-only directory and preset requests in the doctor UI. Mutation routes retain their existing roles. This extension does not change appointment duration or admin scheduling behavior.

## Single-occurrence closures with affected visits

Keep the dated schedule row and set `closed_at` under the booking transaction lock. Availability and reservation checks exclude closed rows. The managed schedule dialog lists active affected visits by reference and links to the existing consent workflow. Closing a block leaves existing visit states and all other occurrences intact. A one-off replacement may fit inside a closed occurrence, and ordinary reservation checks continue to protect existing bookings. Apply the additive closure migration before rollout.

Reopening clears `closed_at` under the same lock after checking the occurrence has time remaining, its doctor and any parent preset are active, and no open session overlaps for that doctor. Reopening affects one occurrence and preserves all reservations.
