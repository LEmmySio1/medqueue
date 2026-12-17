# ADR 0017: Enforce one active role per account

**Status:** Accepted

## Context

Member provisioning previously allowed an existing account to accumulate additional roles, making role-based access ambiguous.

## Decision

Each account has one active application role. When an administrator adds a member using an existing active email, the requested role must match the account's current role. A matching doctor receives a `doctor_facilities` assignment for the selected facility; a matching administrator, nurse, or staff member receives a `staff_facilities` assignment. A mismatched role is rejected. Public patient registration rejects an already-registered email and directs the user to sign in.

## Consequences

Accounts are not duplicated and role authorization remains deterministic. One account can still be assigned to multiple facilities through role-specific assignments. Role changes require an explicit account-management workflow.
