# ADR 0005: Scope member administration to an active facility

**Status:** Accepted

## Context

Facility administrators need to create, edit, and remove doctors, nurses, staff/receptionists, and other administrators. Members can be assigned to more than one facility, so global user CRUD would expose unrelated data and make a delete operation unsafe.

## Decision

Use dedicated `/api/admin/members` endpoints that require an active administrator assignment at the selected facility. Creation provisions the person, user, role, and the appropriate facility assignment atomically. Doctors receive a `doctor_facilities` assignment; the remaining roles receive a `staff_facilities` assignment.

Only root and administrator roles may list, search, edit, or remove members. Editing is limited to basic account identity details for a member assigned to the selected facility. Removal deletes the selected facility assignment only, preserving the account and any other facility assignment: doctors use `doctor_facilities`, while administrators, nurses, and staff use `staff_facilities`.

## Consequences

Each account has one active role. When a member email matches an active account, the member workflow reuses it only when the requested role matches, then adds the facility assignment; public registration rejects existing emails.

Facility member listings aggregate a user's active roles into one row so a multi-role account does not appear repeatedly.

Member management is safely constrained to the facility in the fixed header switcher. A future account-wide deprovisioning feature must be explicitly authorized, audited, and separate from this workflow.

The assigned-members table requests ten rows at a time and sends search terms to the API, so searches cover the authorized facility directory before pagination rather than filtering only browser-held rows.
