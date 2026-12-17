# Public care network and contact

## Purpose

Expose privacy-minimized facility discovery and public contact.

## Evidence

- [apps/api/src/app/controllers/PortalController.ts](../../../apps/api/src/app/controllers/PortalController.ts)
- [apps/api/src/app/controllers/ContactController.ts](../../../apps/api/src/app/controllers/ContactController.ts)
- [apps/web/src/routes/routes.tsx](../../../apps/web/src/routes/routes.tsx)

### Architecture decisions

- [0048-public-care-directory.md](../../../docs/adr/0048-public-care-directory.md)
- [0121-public-and-patient-network-directory.md](../../../docs/adr/0121-public-and-patient-network-directory.md)
- [0122-network-directory-pagination-and-seed-profiles.md](../../../docs/adr/0122-network-directory-pagination-and-seed-profiles.md)
- [0123-authenticated-public-portal-account-controls.md](../../../docs/adr/0123-authenticated-public-portal-account-controls.md)
- [0123-patient-directory-doctor-eligibility.md](../../../docs/adr/0123-patient-directory-doctor-eligibility.md)
- [0124-network-directory-search-query-persistence.md](../../../docs/adr/0124-network-directory-search-query-persistence.md)
- [0129-guest-empty-care-search.md](../../../docs/adr/0129-guest-empty-care-search.md)
- [0129-pending-facility-account-setup.md](../../../docs/adr/0129-pending-facility-account-setup.md)

## Requirements

### Requirement: Public discovery

Public network endpoints SHALL support active-facility discovery and supported name, locality, type, and specialization filtering without patient-record disclosure.

#### Scenario: Public search

- **WHEN** a visitor searches the network
- **THEN** permitted public facility information is returned

### Requirement: Facility profiles

Public and patient facility-profile paths SHALL expose the matching privacy-minimized facility information.

#### Scenario: Public profile

- **WHEN** a visitor opens a public facility profile
- **THEN** no private clinical record is included

### Requirement: Care directory

Patient directory and availability workflows SHALL use their defined authentication and doctor-eligibility checks.

#### Scenario: Clinician choice

- **WHEN** a patient selects a facility while finding care
- **THEN** eligible clinicians are offered

### Requirement: Contact validation

The public contact endpoint SHALL validate input and use server-side support/email settings.

#### Scenario: Invalid contact

- **WHEN** a visitor submits an invalid contact payload
- **THEN** the request is rejected before delivery

### Requirement: Reconciled empty and specialization search

Public care search SHALL remain privacy-minimized and bounded. Empty/whitespace guest submissions SHALL select Facilities and list eligible facilities, superseding the earlier mandatory-keyword rule for that case. Nonempty queries SHALL retain the selected supported category and require at least three characters; patient search SHALL retain its distinct authorized contract.

#### Scenario: Reconciled empty and specialization search

- **WHEN** a guest submits an empty care search
- **THEN** the facility category returns eligible privacy-safe results rather than demanding a keyword

### Requirement: Paginated active network and URL state

The active network SHALL expose only privacy-safe eligible facilities with active assigned doctors/accounts, exact locality/type filters, and any-match specialization filters. Bounded pagination SHALL support 24-record card loading, patient city priority before paging, and a debounced trimmed search query persisted with history replacement. It SHALL NOT include private contacts, clinician identities, or appointment data in public network list results.

#### Scenario: Paginated active network and URL state

- **WHEN** a visitor opens a network URL with a nonempty search parameter
- **THEN** the initial request uses that query and paginates eligible results without disclosing private data

### Requirement: Role and assignment aware public entry

Signed-in public navigation SHALL hide registration/sign-in calls to action and offer My Portal only when the role/assignment state permits entry. Root and patient entry SHALL remain distinct; unassigned facility users SHALL be directed to pending setup and SHALL NOT receive implied facility access from a public navigation link.

#### Scenario: Role and assignment aware public entry

- **WHEN** an authenticated facility account lacks an active assignment
- **THEN** public navigation withholds the workspace handoff and guards route it to pending setup
