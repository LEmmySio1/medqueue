# Authorization and portal scopes

## Purpose

Separate public, patient, facility, and database-wide root authority.

## Evidence

- [apps/api/src/app/middleware/Authenticate.ts](../../../apps/api/src/app/middleware/Authenticate.ts)
- [apps/api/src/routes/ResourceRoutes.ts](../../../apps/api/src/routes/ResourceRoutes.ts)
- [apps/web/src/routes/guards.tsx](../../../apps/web/src/routes/guards.tsx)

### Architecture decisions

- [0015-member-role-provisioning.md](../../../docs/adr/0015-member-role-provisioning.md)
- [0017-single-role-account-provisioning.md](../../../docs/adr/0017-single-role-account-provisioning.md)
- [0018-database-enforced-single-active-user-role.md](../../../docs/adr/0018-database-enforced-single-active-user-role.md)

## Requirements

### Requirement: Active token subject

Protected routes SHALL verify bearer claims and confirm the subject remains active with the claimed role.

#### Scenario: Removed role

- **WHEN** a signed token refers to a removed role
- **THEN** protected access is denied

### Requirement: Patient ownership

Patient-owned endpoints SHALL derive identity from the authenticated subject rather than a caller-supplied patient ID.

#### Scenario: Own profile

- **WHEN** a patient requests their profile
- **THEN** the token subject linked profile is selected

### Requirement: Facility assignment

Facility workflows SHALL check the required active assignment and authorized facility in addition to their route role policy.

#### Scenario: Foreign facility

- **WHEN** an unassigned user submits another facility identifier
- **THEN** the operation is refused

#### Scenario: Record from another facility

- **WHEN** an assigned user names their own facility but a record (appointment, schedule, member) that belongs to another facility
- **THEN** the record is not found, because every query filters on both the record identifier and the authorized facility

### Requirement: Doctors act only on visits they handle

Confirming or cancelling a visit through the facility routes SHALL be limited, for the doctor role, to visits where the caller is the appointed or attending doctor and which are not transferred to another doctor. Administrators and staff keep facility-wide control. The API enforces this; hiding the control in the portal is presentation only.

#### Scenario: Another doctor's visit

- **WHEN** a doctor confirms or cancels a visit handled by a different doctor at the same facility
- **THEN** the request is refused (403 or 404) and the visit is unchanged

### Requirement: Root password changes need root's current password

Resetting another account's password, whether through the dedicated password route or the profile route's `newPassword` field, SHALL require the signed-in root's own current password, the same step-up as retiring an account.

#### Scenario: Reset without current password

- **WHEN** root submits a new password for a user without the root's current password
- **THEN** the request is refused and the target password is unchanged

### Requirement: Presentation-only client checks

The web portal's visible or hidden controls SHALL NOT be treated as authorization. Every API handler SHALL enforce role, ownership and facility assignment itself.

#### Scenario: Hidden control called directly

- **WHEN** a user calls an endpoint whose control the portal hides from their role
- **THEN** the API applies its own role and facility checks

### Requirement: Root separation

Root endpoints under /api/root SHALL require root and remain database-wide without active-facility scope.

#### Scenario: Non-root caller

- **WHEN** a facility administrator calls a root endpoint
- **THEN** the role guard denies it

### Requirement: Single active role enforced in storage

Each account SHALL have at most one nondeleted active role, enforced by the partial unique user_roles index as well as application checks. Existing-email member provisioning SHALL reject role mismatch and reuse a matching active account. Migration SHALL NOT choose between conflicting existing active roles silently.

#### Scenario: Single active role enforced in storage

- **WHEN** a concurrent provisioning operation attempts a second active role
- **THEN** the database rejects the conflicting role and preserves historical soft-deleted roles
