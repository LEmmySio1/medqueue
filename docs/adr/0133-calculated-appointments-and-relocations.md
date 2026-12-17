# ADR 0133: Calculated appointment times and consent-based relocation

Status: Accepted

## Decision

Reuse doctor_schedules as dated duty blocks, adding nullable appointment_minutes rather than duplicating a row for every patient time. Shared browser-safe utilities calculate whole-minute starts from appointment duration or patient capacity. Store planned duration on each new appointment. Pending reservations consume capacity; cancelled/referred visits release it. Serialize all supported booking and time-changing operations with the existing schedule advisory lock and revalidate both doctor and patient overlap inside the transaction. Availability is date-bounded, scoped to active providers, and contains no patient records.

Keep planned and actual time separate. Record actual consultation start/completion only on explicit user transitions; do not impose a timer cutoff. Carry ongoing visits across midnight and block concurrent ongoing consultations for the same doctor. Display elapsed/overtime minutes without automatically shifting other patients.

Store appointment_relocations as immutable proposals with source schedule snapshots, participant acceptance timestamps, reason, bounded scheduling-only note, status, and optional replacement visit. Scope reads to the patient, named doctor, or authorized facility team. Proposers may record only their own participant consent; staff cannot approve for either side. A proposed slot is not reserved. Both acceptances trigger an atomic final availability check, creation of a confirmed replacement, and cancellation of the original active booking; preserve old appointments and clinical authorship. Decline/cancel never moves the source. Explicit cancellation revokes old proposals; fresh consent is required after cancellation. Starting consultation or completing referral invalidates outstanding relocation proposals.

Relocation preserves doctor/facility. Doctor/facility changes continue through existing referrals, including separate destination booking for cross-facility care. Preserve referral tags and attribution through accepted relocation ancestry and restrict replacement clinical records to the current doctor. Notifications/outbox writes join the decision transaction; their content contains no medical details. Root administrative cancellation remains database-wide without accepting a facility context.

## Compatibility and rollout

Apply 20261101140000_appointment_slots_and_relocations before deploying API/web. Add fields/tables/indexes; do not reset or reseed. Split future legacy blocks only when no reserved visit uses them, deriving minutes from existing capacity. Keep booked legacy blocks and original appointments untouched. Enrich active preset block metadata so later publication follows the same configured capacity. Historical actual start/completion timestamps stay null when unknown. New appointment choices use schedule ID plus clock as their key. Bookable requests stay within the rolling 366-day published year; load availability one date at a time.

## Verification

Use synthetic PostgreSQL temporary tables with rollback to cover both consent orders, staff proposals, ownership/assignment rejection, target-slot conflicts, duplicate decisions, cancellation revocation, referral ancestry privacy, migration preservation, capacity release, and notification-failure rollback. Pure tests cover slot arithmetic, leftover minutes, invalid values and Philippine booking dates. Existing expiry/referral checks ensure ongoing care is not auto-ended and referral behavior remains intact.

## Existing client compatibility

Use slotView=individual for the new booking UI. Keep unflagged availability at block-start choices with stable schedule IDs, preventing older cached clients from selecting the wrong appointment through duplicate block identifiers. New clients use slotKey to distinguish patient times. Appointment detail links prioritize their authorized source record without bypassing access checks.

## Pending clinical handoffs

Do not silently bypass a pending referral with a scheduling change. Block proposal creation/final acceptance until it is resolved. Explicitly cancelling the source visit closes its pending referral with an actor-attributed event and a privacy-safe notification to the receiver. Accepted referral history remains attached through subsequent relocation chains.

## Integration hardening

ADR 0135 aligns queue-in responsibility checks with clinical reads, shares date-aware reservation overlap with handoff, accepts calculated times in patient/staff workflows, and applies transactional validation to the legacy administrator pending-edit endpoint. No migration or rewrite of historical records is needed.

The appointment picker in both portals uses the shared searchable dropdown. Users can sort the loaded visits by scheduled date and time or patient name without changing eligibility, access, or proposal validation.

A bookable time represents one doctor reservation. A block without `appointment_minutes` is split by capacity (`floor(block minutes / max_slot)`, commit bdda46a and ADR 0034) when `max_slot` is greater than 1; only a block with capacity of 1 or less and no stored minutes offers its single start time. Verified against `AppointmentSlots.ts` (`appointmentMinutes`) in run 3. Pending and confirmed visits both remove overlapping choices. Keep previously booked legacy visits and check availability again within the booking transaction.

Doctors can record the latest timing reason on a confirmed or ongoing visit they handle. The category and timestamp are stored alongside an encrypted note. This does not change reservations, consultation timing, or consent requirements for rescheduling. Apply the additive consultation timing reasons migration before enabling the UI.

Facility admins and staff can notify the patient of a same-day confirmed appointment delay using the existing private notification service. The optional estimate is operational information. Sending the notice leaves the reservation and consent workflow in place.

Booking writes and the facility notification share a transaction. Confirmation commits with both a private patient notice and the facility notification. Patient referral and relocation reads order actionable records ahead of history before applying the existing list limit.

After a proposal decision, the workspace uses the returned status for feedback. Accepted proposals link to the replacement in the appropriate portal when the linked record is available.
