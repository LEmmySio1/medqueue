# ADR 0132: Portal form-label metadata

## Status

Accepted

## Context

Administrator and root forms used inconsistent required and optional markers. In grid-based labels, optional text could be laid out on a separate line from its field name, making the form harder to scan.

## Decision

Use the shared `FormLabelText` primitive whenever a portal label explicitly declares required or optional status. It keeps status metadata inline with its field name, displays required status as a red asterisk, and presents optional status as muted `(optional)` text. Root and administrator labels associated directly with native required controls receive the same red marker through the portal form styles, so existing forms stay consistent without changing their validation contracts.

## Consequences

This is a presentation and accessibility-cue change only: browser and server validation remain authoritative. New administrator and root form controls must declare their required status visibly and keep optional metadata on the label line.

## Verification

Run the web build and manually inspect a root user-creation dialog, root catalog dialogs, and an administrator edit form at desktop and narrow viewport widths.
