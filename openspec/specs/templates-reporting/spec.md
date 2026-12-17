# Templates and reports

## Purpose

Render scoped templates and authorized clinical/operational reports.

## Evidence

- [apps/api/src/app/controllers/TemplateController.ts](../../../apps/api/src/app/controllers/TemplateController.ts)
- [apps/api/src/app/services/TemplateRenderer.ts](../../../apps/api/src/app/services/TemplateRenderer.ts)
- [apps/api/src/app/services/HtmlPdf.ts](../../../apps/api/src/app/services/HtmlPdf.ts)
- [apps/api/src/templates/reports](../../../apps/api/src/templates/reports)

### Architecture decisions

- [0046-facility-pdf-report-exports.md](../../../docs/adr/0046-facility-pdf-report-exports.md)
- [0059-template-isolation-and-managed-file-delivery.md](../../../docs/adr/0059-template-isolation-and-managed-file-delivery.md)
- [0076-scoped-report-template-rendering.md](../../../docs/adr/0076-scoped-report-template-rendering.md)
- [0077-template-sample-delivery.md](../../../docs/adr/0077-template-sample-delivery.md)
- [0094-appointment-follow-up-filter-and-clinical-intake-label.md](../../../docs/adr/0094-appointment-follow-up-filter-and-clinical-intake-label.md)
- [0105-curated-event-logs-and-template-editors.md](../../../docs/adr/0105-curated-event-logs-and-template-editors.md)
- [0107-shared-report-workspace.md](../../../docs/adr/0107-shared-report-workspace.md)
- [0130-light-tiptap-document-surfaces.md](../../../docs/adr/0130-light-tiptap-document-surfaces.md)
- [0131-windows-pdf-browser-fallback.md](../../../docs/adr/0131-windows-pdf-browser-fallback.md)
- [0133-canonical-clinician-routes-and-seed-attribution.md](../../../docs/adr/0133-canonical-clinician-routes-and-seed-attribution.md)

## Requirements

### Requirement: Template scopes

Template management SHALL distinguish facility and root/global templates under their matching access policies.

#### Scenario: Facility edit

- **WHEN** an administrator edits a facility template
- **THEN** the mutation stays in the permitted scope

### Requirement: Editor workflows

Template tooling SHALL support its implemented save, revision, preview, sample, and reset operations.

#### Scenario: Preview

- **WHEN** an authorized editor requests a sample preview
- **THEN** rendering a preview does not imply a production send

### Requirement: Authorized clinical content

Reports SHALL query within authorized patient/facility/root scope and decode protected clinical fields before rendering.

#### Scenario: Encrypted report field

- **WHEN** an authorized report includes encrypted diagnosis text
- **THEN** the permitted report contains its decrypted value

### Requirement: PDF browser configuration

PDF generation SHALL honor an explicit browser path; only an unset Windows development path may use the documented fallback.

#### Scenario: Configured path

- **WHEN** an operator supplies PUPPETEER_EXECUTABLE_PATH
- **THEN** the path is not silently replaced

### Requirement: Protected definitions and per-facility isolation

Templates SHALL use immutable slugs, protected definition catalogs, independent facility assignments, scoped data contracts, escaped authorized rows, and revisioned reset behavior. Facility provisioning and idempotent reconciliation SHALL create missing assignments transactionally without overwriting valid customizations. Derived portal URLs SHALL come from server configuration rather than arbitrary author input.

#### Scenario: Protected definitions and per-facility isolation

- **WHEN** a new facility is created or reconciliation reruns
- **THEN** its missing template assignments are provisioned while valid authored content remains intact

### Requirement: Fixture-only samples and specialized editors

Template samples SHALL use the selected scope and server-declared fixture contract, never production patient rows. Email samples SHALL target only the authenticated author's account email and reports SHALL download privately. Email and report editors SHALL use their intended distinct document tools, preserve literal tokens, and maintain readable report surfaces.

#### Scenario: Fixture-only samples and specialized editors

- **WHEN** an author requests a sample with unsaved content
- **THEN** the authorized fixture-only render goes to the permitted self-email or private PDF path

### Requirement: Shared report workspace with enforced role policy

A shared report workspace SHALL retain separate facility/root route contracts, per-kind role permissions, required patient selection, and private in-memory attachment delivery. Facility exports SHALL reauthorize selected-facility access; nursing appointment exports SHALL restrict selectable/requested status to Confirmed or Completed. Browser-hidden cards SHALL NOT be the only enforcement.

#### Scenario: Shared report workspace with enforced role policy

- **WHEN** a nurse manually requests an appointment export outside the permitted statuses
- **THEN** the API rejects it even if a download URL is constructed directly

### Requirement: Operator-controlled PDF fallback

An explicit PUPPETEER_EXECUTABLE_PATH SHALL be the sole operator-provided candidate. Without it, the renderer SHALL try the default browser, then only on Windows may attempt installed Microsoft Edge after launch failure. Other operating systems SHALL retain default-only behavior.

#### Scenario: Operator-controlled PDF fallback

- **WHEN** an explicit browser executable is configured but fails
- **THEN** the renderer does not silently replace the operator-selected path
