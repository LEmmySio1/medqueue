# ADR 0127: Root account restoration lifecycle

## Status

Accepted

## Context

Root administrators need to inspect retired user, patient, clinician, and staff accounts without treating them as usable accounts. A deliberate restoration path is also necessary when an account was retired by mistake. The product must preserve its current root-only scope and must not reintroduce facility context into root workflows.

## Decision

An active account has `users.is_active = true` and `users.deleted_at is null`. A retired account has `users.is_active = false` and a non-null `users.deleted_at`. Retiring an account also soft-deletes its linked person record; doctors additionally receive `doctors.is_active = false` and a non-null `doctors.deleted_at`. The API disables associated facility assignments while preserving roles and historical clinical data so inactive directories can still identify the account's original role.

Root directories request active or inactive records explicitly. Active Users, Patients, Staff, Doctors, and Nurses expose Edit and Delete controls; their inactive counterparts expose only Restore. Restore opens a confirmation dialog that states access will be restored and requires the currently signed-in root user's password. The root-only restore endpoint verifies that password before restoring the linked account, person, doctor record, and its previous doctor or staff facility assignments.

The shared searchable dropdown accepts a `required` flag. Optional selectors start with a `None` option whose value is empty; required selectors do not render that option. The root account editor uses this shared dropdown for its optional Gender field and lays out name, contact, and demographic pairs predictably on wider screens.

## Consequences

Root users can safely distinguish retired accounts from active accounts and reverse a retirement without recreating records. Restoring an account re-enables its former facility assignments, so roots must use the password confirmation as the deliberate security checkpoint. Deploy the API migration before enabling the web restore control because doctor soft-deletion depends on the new `doctors.deleted_at` column.
