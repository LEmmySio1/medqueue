# ADR 0087: Keep root appointments in the root workspace

**Status:** Accepted

## Context

The database-wide root appointment register included a per-row Administrator Portal action. Selecting it stored a facility ID in browser session storage and navigated to the facility-scoped operational appointment page. This mixed a network oversight workflow with an operational facility handoff and made the root appointment page appear to lead into the administrator portal.

## Decision

Root Appointments remains a root-only, database-wide workspace. Its row actions are limited to reviewing authorized appointment details and editing pending appointments through root endpoints. It does not read or write active-facility context and does not link to the administrator portal.

The explicit facility handoff remains available only in the root Facilities directory, where the selected facility is the subject of the handoff and the established confirmation flow can communicate its scope.

## Consequences

Root users retain network-wide appointment oversight without an accidental context switch. Facility-scoped appointment operations continue to require intentional entry through the supported facility handoff, and API authorization remains the authority for every request.
