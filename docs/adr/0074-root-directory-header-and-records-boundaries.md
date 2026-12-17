# 0074 Root directory header and records boundaries

## Context

Root directory pages combine a page title, search controls, records table, and pagination. When all of these were nested in the shared header surface, the table met the header border and appeared to be part of the same box.

## Decision

Render the root directory title and search controls in their own `portal-page-header` card. Render notices, the table card, pagination, and dialogs as sibling content beneath that header, with shared vertical spacing. The table component owns its own border and does not add an outer margin.

## Consequences

Doctors, nurses, patients, facilities, users, appointments, and specializations have consistent visual boundaries without duplicated page-specific markup. This is presentation-only and does not change root authorization, directory queries, sorting, or pagination behavior.
