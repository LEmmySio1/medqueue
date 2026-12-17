# ADR 0142: Doctor intake and pending decisions

## Decision

Show intake readiness on today's doctor queue and read-only vitals in the authorized consultation. The queue exposes a recorded flag and the consultation includes the latest intake record. My Practice Today shows decisions awaiting the doctor at the selected facility.

The consultation compares diagnosis and prescription against their last saved values. The shared navigation guard checks that state before following links or opening notifications. Facility switches use the existing discard confirmation. Unsaved text stays in the consultation form's memory.

## Consequences

No migration is required. The intake, consultation, referral, and appointment-change authorization rules still apply.

The doctor overview now supplies pending decision totals from the database before the history limit. The existing lists put actionable decisions first, oldest first. The appointment preview uses the attending doctor when present and retains ongoing consultations across midnight at the selected facility.
