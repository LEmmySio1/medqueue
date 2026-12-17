# Shared portal interaction and presentation

## Purpose

Record the reviewed ADR-derived contracts for shared portal interaction and presentation. These decision-derived requirements are intended contracts; source links and the traceability register identify historical refinements and unresolved runtime differences.

## Evidence

### Architecture decisions

- [0003-web-dashboard-and-facility-scoping.md](../../../docs/adr/0003-web-dashboard-and-facility-scoping.md)
- [0010-dashboard-facility-header-context.md](../../../docs/adr/0010-dashboard-facility-header-context.md)
- [0020-dashboard-ui-feedback-and-confirmation.md](../../../docs/adr/0020-dashboard-ui-feedback-and-confirmation.md)
- [0033-shared-form-controls-and-session-exit.md](../../../docs/adr/0033-shared-form-controls-and-session-exit.md)
- [0040-account-settings-layout.md](../../../docs/adr/0040-account-settings-layout.md)
- [0041-uniform-dashboard-metric-cards.md](../../../docs/adr/0041-uniform-dashboard-metric-cards.md)
- [0051-user-theme-preference.md](../../../docs/adr/0051-user-theme-preference.md)
- [0055-shared-modal-transitions-and-specialization-search.md](../../../docs/adr/0055-shared-modal-transitions-and-specialization-search.md)
- [0056-semantic-portal-navigation-and-bounded-pagination.md](../../../docs/adr/0056-semantic-portal-navigation-and-bounded-pagination.md)
- [0057-clinical-modal-record-presentation.md](../../../docs/adr/0057-clinical-modal-record-presentation.md)
- [0058-dense-listing-presentation.md](../../../docs/adr/0058-dense-listing-presentation.md)
- [0061-full-width-portal-sidebar-navigation.md](../../../docs/adr/0061-full-width-portal-sidebar-navigation.md)
- [0065-uniform-admin-and-root-page-container.md](../../../docs/adr/0065-uniform-admin-and-root-page-container.md)
- [0074-root-directory-header-and-records-boundaries.md](../../../docs/adr/0074-root-directory-header-and-records-boundaries.md)
- [0084-consolidated-clinician-directory-header.md](../../../docs/adr/0084-consolidated-clinician-directory-header.md)
- [0088-semantic-portal-table-actions.md](../../../docs/adr/0088-semantic-portal-table-actions.md)
- [0089-table-loading-skeletons.md](../../../docs/adr/0089-table-loading-skeletons.md)
- [0090-list-refresh-controls.md](../../../docs/adr/0090-list-refresh-controls.md)
- [0091-page-action-control-consistency.md](../../../docs/adr/0091-page-action-control-consistency.md)
- [0092-retained-list-refresh-overlay.md](../../../docs/adr/0092-retained-list-refresh-overlay.md)
- [0093-filled-portal-actions.md](../../../docs/adr/0093-filled-portal-actions.md)
- [0096-single-root-appointment-view-action.md](../../../docs/adr/0096-single-root-appointment-view-action.md)
- [0097-avatar-account-menu-and-tools-workspace.md](../../../docs/adr/0097-avatar-account-menu-and-tools-workspace.md)
- [0100-admin-root-topbar-theme-switch.md](../../../docs/adr/0100-admin-root-topbar-theme-switch.md)
- [0101-admin-root-page-control-bars.md](../../../docs/adr/0101-admin-root-page-control-bars.md)
- [0102-dark-theme-switch-and-utility-icon-contrast.md](../../../docs/adr/0102-dark-theme-switch-and-utility-icon-contrast.md)
- [0106-tabler-web-iconography.md](../../../docs/adr/0106-tabler-web-iconography.md)
- [0108-page-action-search-icon-inset.md](../../../docs/adr/0108-page-action-search-icon-inset.md)
- [0110-root-portal-visual-controls.md](../../../docs/adr/0110-root-portal-visual-controls.md)
- [0115-appointment-reference-presentation.md](../../../docs/adr/0115-appointment-reference-presentation.md)
- [0130-light-tiptap-document-surfaces.md](../../../docs/adr/0130-light-tiptap-document-surfaces.md)
- [0132-portal-form-label-metadata.md](../../../docs/adr/0132-portal-form-label-metadata.md)

## Requirements

### Requirement: Accessible shell navigation and facility snapshots

Administrator/root shell navigation SHALL preserve full-width accessible links and a responsive drawer with keyboard dismissal/focus behavior. Facility context SHALL use the current role policy and an authorized JWT-keyed in-memory snapshot, notifying consumers only when the selected ID changes. Root's independent portal SHALL NOT inherit the historical facility selector.

#### Scenario: Accessible shell navigation and facility snapshots

- **WHEN** the shell remounts during internal navigation with unchanged assignments
- **THEN** the authorized facility snapshot remains stable without emitting a redundant facility-change event

### Requirement: Shared modal and confirmation contract

Portal dialogs SHALL compose the shared modal with named close controls, trapped/restored focus, controlled scrolling, and pending-submit protection. The current generic modal SHALL NOT dismiss on backdrop click, superseding the older generic backdrop-dismissal description. Confirmation cancellation SHALL NOT invoke the destructive action; specialized handoff dialogs SHALL follow their explicit current behavior.

#### Scenario: Shared modal and confirmation contract

- **WHEN** a user cancels a confirmation or attempts to close a submitting generic modal
- **THEN** no destructive mutation runs and submission-time close protection remains effective

### Requirement: Account and dashboard layout primitives

Account settings SHALL use a responsive primary security panel and companion idle-timeout controls; shared operational metric cards SHALL retain consistent dimensions. Administrator/root shells SHALL own the shared max-w-7xl page container, while child pages SHALL avoid duplicate outer widths/padding. Historical full-width descriptions SHALL NOT override current shell ownership.

#### Scenario: Account and dashboard layout primitives

- **WHEN** a detail page mounts inside an operational shell
- **THEN** it inherits the shell width rather than adding a competing outer container

### Requirement: Shared fields and form-label metadata

Portal choices SHALL use the shared searchable dropdown with appropriate optional/required semantics, password inputs SHALL expose accessible visibility controls, and pending mutation forms SHALL disable editable fields. Explicit label metadata SHALL use FormLabelText with an inline red required marker or muted optional text; failure SHALL preserve edit input for correction.

#### Scenario: Shared fields and form-label metadata

- **WHEN** a required portal form is submitted and fails validation
- **THEN** inline labels remain clear, entered values remain available, and pending controls return to editable state

### Requirement: Dense records and semantic actions

Table actions SHALL remain compact/nonwrapping inside responsive overflow regions and use shared intent-colored filled TableActionButton controls with accessible names. RootDirectoryTable SHALL supply its single neutral View action, with renderActions reserved for additional actions. Email truncation SHALL retain full-value access; appointment references SHALL use ordinary interface typography.

#### Scenario: Dense records and semantic actions

- **WHEN** a root appointment row renders its actions
- **THEN** it has one View control, any authorized additional action, and no duplicated View button

### Requirement: Pagination and shared directory headers

Portal pagination SHALL accept an accessible page number committed on Enter/blur and clamp it to the API-provided page bounds. Root directory headers and records SHALL retain their structural separation; clinician tabs SHALL share one persistent search/header without duplicating it inside each view. Facility Types SHALL remain a tabbed facility-management destination rather than a redundant sidebar item.

#### Scenario: Pagination and shared directory headers

- **WHEN** a user changes clinician tabs or enters an out-of-range page
- **THEN** search context persists and pagination requests stay inside valid bounds

### Requirement: Initial and retained refresh feedback

Tables SHALL use decorative skeleton rows plus a single screen-reader loading announcement and aria-busy for initial loading. Populated refreshes SHALL retain current rows under ListLoadingOverlay, including failure, and shared RefreshListButton SHALL provide fixed visible text, accessible naming, disabled state, and reduced-motion-safe feedback.

#### Scenario: Initial and retained refresh feedback

- **WHEN** a populated list refresh fails
- **THEN** its existing records remain visible and loading feedback resolves without reverting to an empty initial skeleton

### Requirement: Attached page-action bars

PageActions SHALL offer a left search slot and grouped right controls, render nothing when empty, and support attached header treatment. Inputs/dropdowns/actions SHALL align at the shared control height with accessible names, single-line summaries, visible focus, and an inset noninteractive search icon that cannot overlap input text.

#### Scenario: Attached page-action bars

- **WHEN** search and filters render below a page header
- **THEN** their shared attached bar keeps aligned controls and sufficient icon-to-text clearance

### Requirement: Account menu and scoped tools

The shared avatar menu SHALL order My Profile, Account Settings, and Logout, keeping personal actions out of administrator/root sidebars. Tools routes/cards and location-derived breadcrumbs SHALL follow the portal's role policy, with root tools independent from selected-facility context and aria-current on the current breadcrumb.

#### Scenario: Account menu and scoped tools

- **WHEN** a staff user opens facility Tools
- **THEN** only permitted tool cards appear and breadcrumbs identify the current portal location

### Requirement: Theme preference and visual controls

The authenticated account SHALL own its light/dark preference. Shared top-bar theme switching SHALL update optimistically and restore on persistence failure. Root visual settings SHALL persist validated booleans at PORTAL_VISUALS_PATH, with writes root-only and reads limited to root/admin; hiding headers SHALL preserve actions and disabling theme switching SHALL remove its corresponding controls.

#### Scenario: Theme preference and visual controls

- **WHEN** a theme save fails or root disables switching
- **THEN** the prior theme is restored on failure and configured switch controls remain consistently hidden

### Requirement: Iconography and document surfaces

Portal interface icons SHALL use the shared Tabler-based system while preserving accessible names and semantic treatments. TipTap authoring/read-only documents SHALL keep white surfaces, dark document text, and literal escaped variable insertion even in dark portals. Reports SHALL normalize unsuitable inherited text colors; malformed-default repair SHALL NOT overwrite valid customizations.

#### Scenario: Iconography and document surfaces

- **WHEN** a dark-theme author inserts a template variable or opens a report document
- **THEN** the token remains literal and the document remains a readable office-style surface
