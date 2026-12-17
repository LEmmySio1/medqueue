# ADR 0125: Root directory account editing and retirement

## Context

Root administrators need to correct account contact details and retire network accounts without removing clinical, appointment, or audit history. The root portal has no active-facility context, so this behavior must remain database-wide and be enforced by root-only API routes.

## Decision

The root directories for users, patients, doctors, nurses, and staff expose an informational Edit action and a danger Retire action. Edit opens a root-authorized account form that loads and saves allowlisted identity, demographic, contact, display-name, and email fields only. The extra-large, responsive modal identifies the selected user ID and account in a persistent warning context, uses the shared province, city/municipality, country, and nationality selectors, and validates required fields before saving. Account security is a separate card using the same visual treatment as facility access, keeping optional password reset controls distinct from personal-data fields. Account directory kinds resolve through explicit role and display-label mappings, so the Staff endpoint and modal title retain the complete `staff` name. Email remains locked behind an inline lock control, with an accessible help popup explaining the protection: the root user must enter their own current password to unlock editing, and the API verifies that password again when an email change is saved. Optional matched new-password fields are saved with the profile in one transaction, with the API hashing the password without returning the existing hash and revoking all remembered sessions. Retirement requires a confirmation dialog and uses `DELETE /api/root/:kind/:id`; it sets the linked user inactive and soft-deleted, clears remembered-session data, and disables related doctor or staff facility assignments. Doctors are also marked inactive. The API rejects self-retirement and all root-directory mutation routes remain root-only.

## Consequences

Retired accounts disappear from active root directories and cannot authenticate, while their historical data remains available to authorized audit and reporting workflows. No schema migration is required. API and web deployments must be released together so the new root actions have their corresponding protected endpoints.
