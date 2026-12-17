# Root administration and directories

## Purpose

Manage organizations, facilities, accounts, catalogs, and retained records at database scope.

## Evidence

- [apps/api/src/app/controllers/RootPortalController.ts](../../../apps/api/src/app/controllers/RootPortalController.ts)
- [apps/api/src/routes/ResourceRoutes.ts](../../../apps/api/src/routes/ResourceRoutes.ts)
- [apps/web/src/pages/root](../../../apps/web/src/pages/root)

### Architecture decisions

- [0042-root-portal-and-database-wide-read-model.md](../../../docs/adr/0042-root-portal-and-database-wide-read-model.md)
- [0053-root-specialization-catalog.md](../../../docs/adr/0053-root-specialization-catalog.md)
- [0054-normalized-facility-types.md](../../../docs/adr/0054-normalized-facility-types.md)
- [0063-doctor-detail-pages-by-portal-scope.md](../../../docs/adr/0063-doctor-detail-pages-by-portal-scope.md)
- [0086-root-facility-handoff-and-dark-feedback.md](../../../docs/adr/0086-root-facility-handoff-and-dark-feedback.md)
- [0087-root-appointment-workspace-boundary.md](../../../docs/adr/0087-root-appointment-workspace-boundary.md)
- [0114-root-organization-directory.md](../../../docs/adr/0114-root-organization-directory.md)
- [0125-root-directory-account-retirement.md](../../../docs/adr/0125-root-directory-account-retirement.md)
- [0126-root-account-status-and-retirement-confirmation.md](../../../docs/adr/0126-root-account-status-and-retirement-confirmation.md)
- [0127-root-account-restoration.md](../../../docs/adr/0127-root-account-restoration.md)
- [0128-root-user-provisioning.md](../../../docs/adr/0128-root-user-provisioning.md)
- [0129-pending-facility-account-setup.md](../../../docs/adr/0129-pending-facility-account-setup.md)
- [0130-root-user-facility-assignment-management.md](../../../docs/adr/0130-root-user-facility-assignment-management.md)
- [0133-canonical-clinician-routes-and-seed-attribution.md](../../../docs/adr/0133-canonical-clinician-routes-and-seed-attribution.md)

## Requirements

### Requirement: Root-only tools

Root administration SHALL require root and remain distinct from active-facility workspaces.

#### Scenario: Administrator call

- **WHEN** a facility administrator calls root organization creation
- **THEN** the root guard denies it

### Requirement: Facility hierarchy

Facility provisioning SHALL validate its required organization relationship and facility data.

#### Scenario: Invalid organization

- **WHEN** root submits a facility without a valid required organization
- **THEN** the request is rejected

### Requirement: Explicit role mapping

Directory editing/retirement/restoration SHALL map directory kinds to access roles explicitly, including the singular staff role.

#### Scenario: Staff editor

- **WHEN** root edits a staff directory record
- **THEN** staff resolves to the correct access role

### Requirement: Provisioning and assignment

Account provisioning SHALL validate complete person/account data and required doctor specialization; facility assignments SHALL be managed explicitly.

#### Scenario: Unassigned doctor

- **WHEN** root creates a doctor without adding a facility assignment
- **THEN** facility access is not implied

### Requirement: Retained lifecycle

Directory retirement/restoration SHALL use the implemented soft-delete/restore workflow for audit-relevant retained records.

#### Scenario: Restore

- **WHEN** root restores an eligible retired account
- **THEN** the explicit restoration workflow is applied

### Requirement: Separate root portal and scoped clinician records

Root SHALL use its independent route/shell/API family and database-wide schedule/read models rather than /admin/root aliases. Facility clinician details SHALL constrain all metrics/records to the authorized facility, while root details SHALL label network-wide activity and never derive scope from browser facility state.

#### Scenario: Separate root portal and scoped clinician records

- **WHEN** root opens a clinician record while an old facility selection exists in browser state
- **THEN** the record still uses the independent database-wide root read model

### Requirement: Catalog and organization provisioning

Root-only creation SHALL validate normalized specialization/type/organization names and reject duplicates. Organizations SHALL precede facility provisioning and expose structured Philippine contact addresses plus API-derived facility counts. Generic catalog mutations SHALL retain the same root authorization boundary.

#### Scenario: Catalog and organization provisioning

- **WHEN** a non-root account attempts catalog creation or root submits an invalid organization locality
- **THEN** the API refuses the unauthorized or invalid mutation

### Requirement: Explicit facility handoff and dirty-form guard

Facility handoff SHALL be available only from the root Facilities workflow and require explicit warning confirmation before browser facility context changes. Root appointments SHALL not perform that handoff. Portal guards SHALL warn before discarding mounted dirty forms, clear completed/unmounted form state, and avoid duplicate internal-navigation browser prompts.

#### Scenario: Explicit facility handoff and dirty-form guard

- **WHEN** a user cancels a facility switch or dirty-form navigation warning
- **THEN** the prior workspace/context remains and unsaved state is not silently discarded

### Requirement: Credential-confirmed retirement and restoration

Root account mutations SHALL use explicit role/kind mappings and allowlisted profiles. Email unlock, retirement, and restoration SHALL verify the current root password as required, preserve self-retirement protection, revoke affected access, and retain clinical/audit history. Current inactive Staff/Doctor/Nurse views SHALL allow authorized retained-record editing and Restore without reactivation merely from editing.

#### Scenario: Credential-confirmed retirement and restoration

- **WHEN** root edits an inactive staff profile or deliberately restores it
- **THEN** editing alone does not restore access, while confirmed restoration follows the linked-record/assignment lifecycle

### Requirement: Account provisioning and assignment management

Root user creation SHALL atomically validate person/credentials/role and doctor specialization, with facility assignment optional and explicit for eligible roles. Root Edit User SHALL load active/available facilities with retry feedback and manage individual assignments through root-only endpoints; removal SHALL deactivate the assignment and retain history.

#### Scenario: Account provisioning and assignment management

- **WHEN** root creates an unassigned doctor then removes one later assignment
- **THEN** creation does not imply access and removal preserves assignment history
