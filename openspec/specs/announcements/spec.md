# Announcements and alert acknowledgements

## Purpose

Publish scoped announcements and retain user-specific alert acknowledgements.

## Evidence

- [apps/api/src/app/controllers/AnnouncementController.ts](../../../apps/api/src/app/controllers/AnnouncementController.ts)
- [apps/api/src/routes/ResourceRoutes.ts](../../../apps/api/src/routes/ResourceRoutes.ts)
- [apps/api/src/database/migrations/schema.ts](../../../apps/api/src/database/migrations/schema.ts)

### Architecture decisions

- [0085-portal-announcements.md](../../../docs/adr/0085-portal-announcements.md)
- [0109-admin-portal-root-announcements-route.md](../../../docs/adr/0109-admin-portal-root-announcements-route.md)

## Requirements

### Requirement: Publishing authority

Announcement mutations SHALL enforce administrator facility scope or root authority according to registered routes.

#### Scenario: Unauthorized publisher

- **WHEN** an operational role without publishing authority creates an announcement
- **THEN** the route denies it

### Requirement: Scoped readers

Facility list/detail reads SHALL enforce the registered operational roles and announcement visibility rules.

#### Scenario: Authorized reader

- **WHEN** an eligible facility user requests visible announcements
- **THEN** the permitted content is returned

### Requirement: Persistent read state

Alert acknowledgements SHALL be stored for the authenticated user and survive reloads.

#### Scenario: Dismissal

- **WHEN** a permitted user acknowledges an alert
- **THEN** later reads respect that user acknowledgement

### Requirement: Announcement assets

Announcement assets SHALL use privileged upload routes and validated handling with explicit delivery endpoints.

#### Scenario: Invalid asset

- **WHEN** an uploaded announcement asset fails validation
- **THEN** the upload is rejected

### Requirement: Publication timing and scoped alert acknowledgements

Announcement list/detail visibility SHALL depend on due published_at, and published posts SHALL reject edits/deletion under the established preservation rule. Facility-admin views SHALL show the permitted facility plus network posts, while root management stays independent. Root viewing inside the admin portal SHALL use its local read-only route without management controls. Alert acknowledgement SHALL remain per-user and persistent.

#### Scenario: Publication timing and scoped alert acknowledgements

- **WHEN** a root account opens announcements within the admin portal or tries editing a published post
- **THEN** the local view remains scoped/read-only and the API rejects published-record mutation
