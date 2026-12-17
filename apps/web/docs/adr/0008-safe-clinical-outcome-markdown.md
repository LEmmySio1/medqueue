# ADR 0008: Safe clinical outcome Markdown

## Status

Accepted

## Decision

Appointment diagnosis and prescription fields are stored as Markdown and rendered through one shared React component in the patient, administrator, and root portals. The renderer produces semantic HTML for the editor's supported headings, emphasis, lists, quotes, and inline code. It does not parse or inject raw HTML.

The patient-owned appointment response includes only the outcome attached to each appointment already owned by the authenticated patient. Administrator and root views retain their existing authorization and explicit clinical-disclosure controls.

## Consequences

Clinical notes remain readable and consistently formatted across portals without creating an HTML injection path. Future Markdown additions must be implemented in the shared renderer and reviewed for safe output.

## Verification

Run the web build and confirm a completed appointment renders authored Markdown in patient, administrator, and root portal views.
