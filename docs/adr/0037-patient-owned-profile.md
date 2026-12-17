# ADR 0037: Patient-Owned Personal Profile

**Status:** Accepted

## Context

Patients need to review and correct the personal information stored in their linked `person` record without accessing the privileged people CRUD routes or another patient's record.

## Decision

Add a patient-only My Profile navigation entry and `/patient/profile` form. `GET` and `PUT /api/profile/mine` require the patient role and derive the person ID from the authenticated user ID. The API returns and accepts only editable identity, demographic, address, and mobile-number columns; audit IDs, account credentials, and other account fields are excluded. Browser and API validation require first name, last name, date of birth, and country, reject invalid calendar dates, unsupported gender values, overlong fields, and malformed mobile numbers. The form disables all inputs and the save action while a request is pending. Updating names also updates `users.display_name` in the same transaction.

## Consequences

No database migration is required. Existing JWT name claims remain unchanged until the patient signs in again, although persisted person and account display names update immediately. API authorization does not rely on browser route guards. Verify the web build, API typecheck, and profile validation tests; run the GET/PUT flow against a safe development database when available.

## Verification

The web production build, API no-emit typecheck, and 13 Node tests pass. The standard API emit build remains blocked by the existing `TS5096` compiler configuration; no generated `dist/` workaround is committed. Live database-backed GET/PUT verification was not available in this workspace.

## Operational Self-Service Extension

The admin portal now exposes My Profile for root, admin, doctor, nurse, and staff, with the same shared ProfileForm validation and disabled saving states. Its separate GET/PUT /api/admin/profile/mine routes reuse the self-only controller; /api/profile/mine remains patient-only. Ownership comes exclusively from the authenticated account and does not require facility context. No migration is required. Web build, API no-emit typecheck, and existing profile validation tests pass.
