# ADR 0018: Enforce one active role per account in PostgreSQL

**Status:** Accepted

## Context

ADR 0017 established that an account has one active application role, and member provisioning rejects a request to add a mismatched role. The `user_roles` table did not enforce this rule, so concurrent provisioning or the root-only generic `user-roles` resource could still create multiple active role assignments for one account.

## Decision

Add the partial unique PostgreSQL index `user_roles_one_active_role_per_user_unique` on `user_roles(user_id)` where `deleted_at IS NULL`. Soft-deleted historical assignments remain possible, but an account can have only one current role. Authentication queries also ignore soft-deleted role assignments. Before applying migration `20260916090000_single_active_user_role`, operators must resolve any account that already has multiple active roles; the migration intentionally does not choose a role or silently discard authorization data.

## Consequences

The single-role rule applies consistently to member provisioning, direct root-only role writes, and concurrent requests. Attempts to add a second active role fail at the database boundary. A future role-change workflow must soft-delete or otherwise retire the current role before creating the replacement role, and must update related facility assignments transactionally.
