# ADR 0012: Patient pending appointment edits

## Status

Accepted

## Context

Patients need to correct their appointment request before facility review without being able to alter an appointment that has already entered an operational workflow. The appointments register also presented follow-up information as a separate list column despite that information being available in the appointment record. Patient detail routes were nesting card surfaces inside the patient portal's content frame.

## Decision

The patient portal offers Edit only for pending appointments. Its API updates only patient-owned, non-deleted appointments whose status is still `pending`; it revalidates the requested active facility schedule and rejects overlapping active appointments. The edit dialog reuses the booking fields for facility, doctor schedule, patient complaint, and follow-up flag. The register omits the follow-up column, while details retain visit-type context. Appointment and outcome detail pages use the surrounding portal frame directly and reserve surface treatment for semantic sections rather than wrapping the entire page in an additional card.

## Consequences

Patient edits cannot bypass facility ownership, scheduling, or status controls. A request that becomes confirmed while the dialog is open is rejected by the API and must be handled through the relevant facility workflow. The detail pages have less redundant visual containment while retaining clinical grouping and accessible feedback.
