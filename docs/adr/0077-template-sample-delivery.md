# ADR 0077: Template sample delivery

## Status

Accepted.

## Decision

The facility and root Template Managers provide an action for the selected template type. Report templates download a private A4 PDF sample, and email templates send a sample to the authenticated template author’s own email address. Both actions render fixture-only data using the selected template’s declared server-side data contract, including unsaved editor content supplied by the authorized author.

The server checks the selected template scope and role before rendering. It does not use production patient or operational records for a sample and does not accept a recipient email address. Sample email delivery uses the existing Resend configuration, so it remains unavailable until `RESEND_API_KEY` and `EMAIL_FROM` are configured.

## Consequences

- Authors can verify rendering and delivery without exposing patient data or creating a general-purpose mail relay.
- Sample PDFs use the same private HTML-to-PDF path as reports and are not stored as managed files.
- A template with invalid variables fails sample generation before email delivery or PDF creation.
