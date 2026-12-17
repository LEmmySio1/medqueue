# ADR 0057: Clinical modal record presentation

**Status:** Accepted

## Context

Admin and root portal dialogs present appointment, directory, schedule, workforce, and confirmation details. The existing dialog shell was visually broad and one workforce editor used a page-local overlay, which made the same kind of medical information feel inconsistent across portals.

## Decision

The shared modal uses a compact radius and a quiet clinical record surface. Shared record fields render as white, thin teal-accented entries on the neutral modal body. Confirmation copy receives the same concise record-note treatment. The administrator member editor uses the shared modal and shows the staff role and account email as read-only record context before the editable identity fields.

## Consequences

Admin and root details, including search results, appointments, schedules, directory entries, and clinical consultation records, gain a consistent medical-record hierarchy without changing API contracts, authorization, or data visibility. The existing shared dialog focus handling, reduced-motion behavior, and submission lock remain the interaction authority.
