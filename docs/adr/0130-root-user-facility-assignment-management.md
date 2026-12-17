# 130. Root management of user facility assignments

## Status

Accepted

## Context

After account creation, root administrators need to inspect and manage the facility access for facility-scoped users without editing database records directly. Root and patient accounts do not have facility assignments.

## Decision

The root Edit User account modal shows facility access directly below the protected-account warning while it loads a non-root, non-patient user’s active facility assignments and available active facilities. It supplies a visible retry state if loading fails. Root users can add an assignment or remove one assignment at a time. The API uses root-only endpoints and deactivates removed assignment rows, preserving assignment history.

Opening **Assign facility** shows the search field and a scrollable list within the dialog. Available facilities are sorted A–Z, with embedded numbers sorted naturally and names beginning with digits grouped after letter-led names. Filtering preserves that order.

## Consequences

Facility access can be changed without changing a user’s identity or role. Removing the final active assignment leaves the account signed in but routes it to pending account setup at its next session evaluation.
