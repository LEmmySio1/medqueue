# ADR 0014: Remove facility assignments in bulk without deleting accounts

**Status:** Accepted

## Decision

Root and administrator users can select up to 100 facility-scoped doctors, nurses, or members for bulk removal. The operation validates the selected active facility and role, then removes `doctor_facilities` or `staff_facilities` assignments only.

## Consequences

Bulk removal cannot physically delete a user account or affect assignments at another facility.
