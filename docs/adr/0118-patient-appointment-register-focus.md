# ADR 0118: Keep patient registers focused on scheduling and care milestones

## Context

The patient appointment register included a free-text complaints column alongside its scheduling and status fields, while the Outcomes register included a care-instructions column. The long-form content made both overviews unnecessarily wide and less scannable, particularly on smaller screens.

## Decision

Remove the complaints column from `/patient/appointments` and the care-instructions column from `/patient/outcomes`. Each register retains its scheduling or completed-visit summary fields. The patient can still open the owned appointment or outcome record to review their submitted concern, recorded diagnosis, and care instructions.

## Consequences

This is a presentation-only change. Appointment ownership, API responses, booking, cancellation, and record-detail visibility are unchanged.
