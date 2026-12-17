# 128. Root user provisioning from the database-wide directory

## Status

Accepted

## Context

Root administrators need to create accounts for every supported application role while recording the person data required by the account. The existing Users directory only listed, edited, retired, and restored accounts.

## Decision

The root Users page provides an **Add User** action that opens a large accessible modal. It collects account credentials, any supported role, and the complete person profile. The root-only `POST /api/root/users` endpoint validates the request, creates the person, user, and active role assignment atomically, and creates a doctor profile when the selected role is doctor. A doctor must have a valid specialization; no facility assignment is inferred.

## Consequences

Root users can provision all roles without selecting an active facility. Newly created facility roles and doctors remain unassigned until a separate explicit facility-assignment workflow grants their operational context. The API remains the authorization boundary and the new route is root-only.
