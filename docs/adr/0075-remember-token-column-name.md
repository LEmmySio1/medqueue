# ADR 0075: Canonical Remember-Token Column Name

## Status

Accepted

## Context

The `users` table was introduced with the misspelled `remeber_token` column. The Drizzle model therefore exposed the same misspelling, while the database export already uses the intended `remember_token` spelling. Retaining both spellings would create an inconsistent persistence contract and invite API or client code to use the typo.

## Decision

Expose the field as `users.rememberToken` and persist it in the `users.remember_token` column. Deploy a forward-only migration that renames the existing column, preserving any stored token values. The current login API returns a short-lived JWT and the web login form has no remember-me control, so this schema correction introduces no client request or response field.

## Consequences

Apply the migration before deploying API code that reads or writes the corrected field. Existing values remain intact. Future API and web work must use `rememberToken` / `remember_token`; no compatibility alias for the misspelling is retained.

## Verification

Run the API build after generating the migration. In a development database with the old column, apply the migration and confirm the `users` table contains `remember_token` with its existing values.
