# ADR 0093: Use filled treatments for portal actions

**Status:** Accepted

## Context

Portal pages had a mixture of filled actions and outline-only buttons. The visual distinction was inconsistent across patient, operations, and root workspaces and made secondary actions look like form controls.

## Decision

Apply filled semantic styling to portal buttons that declare a semantic border color. Slate represents neutral actions, teal primary actions, sky informational actions, emerald success actions, amber warnings, and red destructive actions. Form controls and non-interactive surfaces retain their existing borders. Shared table actions, icon actions, modal dismissals, pagination, and reusable return/support actions declare the same filled treatments directly so light and dark themes do not depend on broad utility-color remapping.

## Consequences

The portal has no outline-only action buttons while preserving visible focus, hover, disabled, and semantic states. Semantic foreground and background pairs are explicit in both themes, so shared components remain legible when rendered in a page, table, or modal. Dropdowns, tab lists, pagination fields, page-action surfaces, and the shared admin/root sidebar toggles use dedicated theme hooks so the filled-action safeguard cannot restyle a non-action control. Light-theme dropdown options explicitly define their default surface and copy colors and use the portal border token instead of an action-button color utility, while selected, hovered, and keyboard-highlighted options share a mint treatment. Admin and root keep their chrome inside a dynamic-viewport shell and reserve vertical overflow for the right-side page region, while print restores normal document flow. Dashboard, calendar, refresh, file, consultation, root appointment, patient-record, and template actions declare their semantic fill directly as well; the shared page-control refresh action is primary teal. Modal, account-menu, notification, alert, and notice surfaces likewise define their theme-specific panel and interaction layers. Editor toggles and form controls intentionally remain neutral. This is a presentation-only change; routes, authorization, API contracts, and stored data are unchanged.
