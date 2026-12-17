# ADR 0053: Root-managed specialization catalog

**Status:** Accepted

## Context

Clinical specializations are shared network reference data. Facility-scoped users need to select existing entries while provisioning doctors, but must not create inconsistent catalog values.

## Decision

The root Specializations directory provides an Add Specialization action that opens the shared accessible modal. It submits a name and optional description only to `POST /api/root/specializations`.

The API requires the root role, never receives facility context, normalizes whitespace, validates the name and description lengths, and rejects case-insensitive duplicate names. Generic specialization writes are root-only too; authenticated and operational users may still read the existing catalog where their workflows require it.

## Consequences

Root users can maintain the network catalog without a migration or facility selection. The modal reports validation and API errors inline, keeps requirement markers aligned with their field labels, provides concise field guidance and a description character count, preserves keyboard dialog behavior through the shared component, and refreshes the directory after success. Deploy the API and web changes together; verify with the focused API and web builds.
