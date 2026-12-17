# ADR 0006: Keep operational appointment alerts facility-scoped and actionable

## Context

Facility administrators need an immediate, consistent signal when pending appointments have been left unreviewed even though their scheduled dates are still at least three days away. A client-side scan of a paginated appointment list could omit qualifying records and would not be an authorization boundary.

## Decision

The API exposes an administrator-only, facility-authorized count for pending appointments created before the current Philippine calendar day and scheduled at least three Philippine calendar days ahead. The operational shell displays that count immediately below the top navigation as an urgent warning for administrators only. The UI is composed from a shared alert component that accepts variants, content, and an optional icon.

Appointment notification actions are limited to confirmed appointments in both the browser and API. The API remains the final enforcement point.

## Consequences

The warning remains correct across paginated appointment views and facility switches without exposing appointment identities. Administrators receive a concise count and must use the existing queue to review the affected records. Other portal roles and root-wide workflows retain their existing scope.
