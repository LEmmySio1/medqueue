# ADR 0111: Use one filtered patient appointment list

**Status:** Accepted

## Context

The patient appointment register separated lifecycle states into tabs. This obscured the complete appointment history and required patients to change context to compare scheduled visits. The page also exposed generic column sorting rather than prioritizing the clinical schedule.

## Decision

Render all of a patient's appointments in one list, ordered ascending by scheduled date and time. Replace the status tabs with the shared accessible `SearchableDropdown`, which defaults to **All statuses** and filters the same list without altering the API request or authorization scope. Display a semantic status chip for each appointment so its lifecycle remains visible while scanning the schedule.

## Consequences

Patients can review their complete chronological schedule immediately and narrow it by one status when needed. The behavior is presentation-only: the existing patient-scoped appointment endpoint, cancellation controls, and API authorization rules remain unchanged.
