# 0012: Route-based appointment details

## Decision

Appointment registers link the reference code and View action to protected route-based details. Patient records are addressed by their patient-owned reference code; facility and root records use the authorized appointment identifier within their respective portal routes.

## Consequences

The API scopes patient detail queries to the authenticated patient, facility queries to the active authorized facility, and root queries to root users. Detail pages show the visit, vitals, outcome, cancellation reason, and reschedule reason without exposing records across those scopes. The patient route presents this information using the portal's medical-record visual language.
