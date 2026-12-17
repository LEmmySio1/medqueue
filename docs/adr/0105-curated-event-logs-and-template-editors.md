# ADR 0105: Curated Event Logs and template-specific editors

## Status

Accepted

## Context

The root audit workspace previously recorded every authenticated mutation as a generic request, accepted only a numeric facility ID filter, and loaded one fixed result set. That made activity hard to review and retained too little useful event context. The shared template editor also applied a document-oriented rich-text experience to both email and PDF report templates.

## Decision

Record only a bounded catalog of successful operational events: account sign-in/sign-out; appointment creation, status changes, and patient notifications; consultation outcome saves; care searches; vital recordings; report generation; template changes; managed-file changes; schedule changes; facility-member changes; profile changes; and account-setting changes. Persist only a short allowlist of submitted scalar identifiers as metadata. Do not persist credentials, clinical fields, patient complaints, notes, message or template bodies, file data, or other sensitive payloads.

Root Event Logs default to the latest thirty days and accept facility and date-range filters. The API returns cursor-style batches keyed by the descending immutable event ID; the web client observes a sentinel and requests the next batch only when it approaches the end of the current list. This preserves a stable review order without offset drift.

Email templates use `@react-email/editor`, which is TipTap-based and exports email-ready HTML back through the existing template API. Report templates continue using the existing rich editor so the report authoring surface and PDF rendering contract remain unchanged. Administrator and root desktop sidebar collapse preferences are browser-local UI settings and persist separately per portal.

The Template Manager sidebar's list is a flex child that fills the full height of the editor workspace and scrolls independently. Template variables remain in the authoring editor; the duplicate side-rail catalog is removed. The email editor exposes separate Portal links and Available data menus in its controls. Each menu is derived from the selected template's server-provided variable contract and inserts the approved literal token at the editor cursor; nested data paths are presented as an expandable object structure at any depth. Collections use a guided repeatable-section insertion with clearly labeled item properties, so authors do not insert an array as a scalar value. Editor-ready registration runs once for each editor instance and reads the current parent callback from a ref, preventing parent state updates from re-registering readiness indefinitely. Root-portal links retain their confirmation step.

## Consequences

The audit trail becomes intentional and searchable while retaining a narrow privacy boundary. Existing `event_logs` storage remains compatible; new records carry the curated event type and safe metadata. The React Email dependency increases the web bundle only for the Template Manager route, which remains lazy behind its existing portal route boundary.
