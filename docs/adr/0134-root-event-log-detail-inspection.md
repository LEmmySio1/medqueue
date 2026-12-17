# ADR 0134: Keep root event-log inspection actionable and privacy-bounded

## Status

Accepted

## Context

Root operators need to investigate operational changes without interpreting compressed table cells or gaining access to clinical request payloads. Some updates are addressed entirely through route parameters, so a body-only event record leaves the affected record unclear.

## Decision

Keep Event Logs root-only and expose each entry through the shared accessible modal. Its page header and filter bar are wrapped as one structural workspace, so page-level sibling spacing cannot introduce an accidental visual gap between them. The Recent 30 Days preset derives its start date through the configured portal timezone rather than UTC. The list shows event time, request method, and a truncated request path with the full value available on hover; the Details column stays sized to its action. The modal uses a responsive audit summary followed by separate actor, request, and submitted-record cards; event time is shown in the configured Philippine 12-hour format. Audit capture merges route parameters, approved query filters, and the existing bounded body allowlist, retaining only scalar identifiers and state fields. It continues to reject credentials, tokens, clinical notes, message content, file data, search text, and unapproved fields.

## Consequences

Root users can identify the actor, target record, successful request, and safe GET filters behind an event without expanding the audit boundary into sensitive healthcare content. Existing rows remain compatible and simply show an empty submitted-record state where no safe fields were stored.
