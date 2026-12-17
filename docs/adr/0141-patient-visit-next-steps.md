# ADR 0141: Patient visit next steps

## Decision

Use the existing patient appointment, referral and appointment-change endpoints to summarize upcoming visits and decisions on Find Care. The appointment endpoint offers a scheduling-only upcoming view so the landing page does not fetch clinical histories. A time-change proposal compares its saved source time with the proposed time and links to the patient-owned replacement when available.

Find Care shows up to three rows in each summary list. The upcoming view returns up to four appointments per status so the page can detect overflow and link to the appointment register.

Completed visits start a follow-up through the existing booking form. Prefilled facility and doctor selections use the current booking directory. Confirmed visits surface saved facility instructions and address. The optional calendar download contains a generic appointment title and times, with no patient, clinician, clinical or location fields.

## Consequences

No migration or new approval rules are required. The calendar export is a snapshot. If an appointment changes, the patient can download its updated time.
