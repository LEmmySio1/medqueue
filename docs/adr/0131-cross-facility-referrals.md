# ADR 0131: Cross-facility referrals with separate destination booking

Status: Accepted

## Decision

Extend the existing referral disclosure, attachments, and two-party acceptance workflow with a receiving facility and one active doctor assigned there. The referring doctor needs an active source assignment; the receiving doctor needs an active destination assignment. Only named participants can review the selected disclosure. Referral access never grants access to the source facility's general patient records.

After both acceptances, atomically mark the source visit Referred and archive outgoing notes without changing its original facility, doctor, slot, or working outcome. The receiving doctor may review before patient approval, but acceptance alone starts no consultation and reserves no destination slot. Preserve same-facility takeover semantics.

The patient separately requests a destination appointment using existing schedule and conflict validation. Lock the accepted referral in the booking transaction, verify ownership and the exact active destination/doctor, and link the new visit once. Rescheduling retains that destination. Referral acceptance attribution remains distinct from appointment confirmation. Source and destination doctors cannot use referral history to read each other's later clinical notes.

## Persistence and deployment

Migration 20261030180000_cross_facility_referrals adds the Referred appointment status, destination facility (backfilled from source for existing referrals), an optional destination appointment reference, and lookup/uniqueness indexes. Apply before API/web deployment; do not reset, reseed, or rewrite original clinical records. Existing same-facility referrals remain valid.

## Integration with clinical encryption

Merge referral authorization and attribution with the current portal's encrypted clinical reads, retaining root account role validation and the schema's `clinicalText` columns. Referral snapshots and outgoing outcome archives retain their original stored clinical envelopes; only authorized participant detail decrypts those nested fields using the original column contexts. A same-facility takeover writes encrypted empty diagnosis/prescription values when resetting the working outcome. Invalid envelopes fail closed. Unit regressions cover nested referral disclosure, legacy plaintext compatibility, and malformed archives. Referred is recognized by the heavy-load seeder's status type and remains outside its ongoing/completed vitals selection.

## Workflow validation

PostgreSQL integration tests use synthetic temporary tables and rollback. Cover both approval orders, active assignments, destination inbox isolation, private files, original note preservation, exact destination booking, duplicate booking, rescheduling constraints, and separate live-record authorization.
