# Patient profiles and avatars

## Purpose

Maintain self-owned person profiles and authenticated image assets.

## Evidence

- [apps/api/src/app/services/PatientProfile.ts](../../../apps/api/src/app/services/PatientProfile.ts)
- [apps/api/src/app/controllers/AvatarController.ts](../../../apps/api/src/app/controllers/AvatarController.ts)
- [apps/api/src/app/controllers/PortalController.ts](../../../apps/api/src/app/controllers/PortalController.ts)

### Architecture decisions

- [0037-patient-owned-profile.md](../../../docs/adr/0037-patient-owned-profile.md)
- [0052-public-generated-initials-avatars.md](../../../docs/adr/0052-public-generated-initials-avatars.md)
- [0073-profile-country-directory-and-width.md](../../../docs/adr/0073-profile-country-directory-and-width.md)
- [0095-public-account-consent-and-human-verification.md](../../../docs/adr/0095-public-account-consent-and-human-verification.md)

## Requirements

### Requirement: Profile whitelist

Patient profile reads/updates SHALL use the authenticated patient and whitelist editable person fields.

#### Scenario: Profile update

- **WHEN** a patient updates profile fields
- **THEN** only allowed fields on their linked record change

### Requirement: Profile consistency

Updates SHALL validate personal/locality data and synchronize the account display name in the same transaction.

#### Scenario: Invalid locality

- **WHEN** a submitted locality combination is invalid
- **THEN** an inconsistent profile is not persisted

### Requirement: Image validation

Avatar upload SHALL validate supported contents and size, create configured renditions, and store an opaque API asset URL.

#### Scenario: Invalid image

- **WHEN** an account uploads invalid image content
- **THEN** the upload is rejected

### Requirement: Private avatar access

Private avatar reads SHALL require bearer authentication and the requesting account current avatar reference.

#### Scenario: Other account image

- **WHEN** an account requests an avatar it does not own
- **THEN** the image is not disclosed

### Requirement: Profile completeness and country selection

Patient profile updates SHALL validate required identity/date/country fields and allowed demographic/address/mobile inputs while synchronizing display name transactionally. Public registration SHALL require affirmative consent, repeated password, and the expiring signed first-party challenge; newly incomplete profiles SHALL be gated to profile completion. Country choices SHALL retain ISO alpha-2 values while loading the complete directory.

#### Scenario: Profile completeness and country selection

- **WHEN** a newly registered patient has not completed required profile data
- **THEN** the portal allows the profile editor while withholding other patient workflows

### Requirement: Privacy-safe generated initials

The public initials endpoint SHALL validate its bounded seed and return deterministic SVG initials without loading accounts, private avatar storage, or uploaded files. Private account-photo delivery SHALL remain a separate authenticated contract.

#### Scenario: Privacy-safe generated initials

- **WHEN** a public visitor requests an initials image
- **THEN** the SVG is generated from the supplied label without disclosing an account record
