# ADR 0103: Debounce privileged portal searches and filter facility members by role

**Status:** Accepted

## Context

Administrator and root directory inputs issued a request for every keystroke. The facility Members page also required operators to search by name or email when narrowing a large, mixed-role workforce.

## Decision

Apply a short, shared 300 ms debounce at administrator and root directory request boundaries while keeping each search input responsive and resetting pagination immediately. The facility Members page sends an optional validated `role` query parameter to its existing authorized endpoint; filtering occurs before the paginated response is calculated.

## Consequences

Typing produces fewer superseded directory requests without changing portal authorization, scope, or search text behavior. Member role filters preserve accurate result totals and pagination for the active facility. Verify with the focused web lint/build checks and API build.
