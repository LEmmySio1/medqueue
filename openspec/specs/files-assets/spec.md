# Managed files and assets

## Purpose

Control upload validation, explicit download grants, public assets, and file lifecycle.

## Evidence

- [apps/api/src/app/controllers/FileController.ts](../../../apps/api/src/app/controllers/FileController.ts)
- [apps/api/src/app/services/FileStorage.ts](../../../apps/api/src/app/services/FileStorage.ts)
- [apps/api/src/app/services/UploadPolicy.ts](../../../apps/api/src/app/services/UploadPolicy.ts)

### Architecture decisions

- [0059-template-isolation-and-managed-file-delivery.md](../../../docs/adr/0059-template-isolation-and-managed-file-delivery.md)
- [0060-portal-template-and-file-management-ui.md](../../../docs/adr/0060-portal-template-and-file-management-ui.md)
- [0083-patient-shared-files-and-root-professionals.md](../../../docs/adr/0083-patient-shared-files-and-root-professionals.md)

## Requirements

### Requirement: Validated uploads

Uploads SHALL enforce configured content and upload-policy constraints before recording managed files.

#### Scenario: Disallowed upload

- **WHEN** a file violates the active policy
- **THEN** it is rejected

### Requirement: Private downloads

Private download SHALL require ownership, explicit download permission, or root authority.

#### Scenario: No grant

- **WHEN** an unrelated authenticated user requests a private file
- **THEN** the file is not disclosed

### Requirement: Explicit public assets

Public file delivery SHALL require public access status; public template assets SHALL use the distinct template asset/storage restriction.

#### Scenario: Private public-link attempt

- **WHEN** a public URL references a private file
- **THEN** the public handler refuses it

### Requirement: Storage boundary

Delivery SHALL resolve keys within the managed upload root and SHALL NOT serve arbitrary filesystem paths.

#### Scenario: Escaping location

- **WHEN** a resolved location falls outside the managed root
- **THEN** delivery is refused

### Requirement: Lifecycle and policy

The supported owner/root workflows SHALL distinguish soft deletion, root restoration, and permanent removal, and root SHALL control persisted upload policy.

#### Scenario: Restore

- **WHEN** root restores an eligible deleted file
- **THEN** restoration does not grant unrelated users access

### Requirement: Owner and explicit-share presentation

Managed files SHALL preserve owner/explicit-share access and segregate public template assets from ordinary private uploads. Patients SHALL receive only active files explicitly granted to their account and a download-only workspace. Shared file views SHALL be read-only where prescribed and SHALL NOT expose storage paths, unrelated recipients, or upload controls to patients.

#### Scenario: Owner and explicit-share presentation

- **WHEN** a patient opens Shared Files
- **THEN** only active explicitly permitted downloads appear without sharing or upload controls
