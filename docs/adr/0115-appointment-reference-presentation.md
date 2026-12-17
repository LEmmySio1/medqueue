# ADR 0115: Present appointment references as ordinary interface text

## Context

Appointment reference codes are identifiers for people and care teams, not source code or machine-facing values. Rendering them with a monospace font made the appointment tables and detail pages feel technical and visually inconsistent with surrounding patient and clinical information.

## Decision

Use the portal's normal sans-serif typography for appointment reference codes in root, facility, and patient views. Keep existing link color, weight, focus treatment, and secondary-label hierarchy where they communicate an available action or context. Do not change monospace styling for genuine technical data such as audit metadata, JSON previews, or template variables.

## Consequences

Appointment lists, details, outcomes, and clinical cards present references as familiar clinical-system labels while preserving navigability and accessibility. The change is visual only and does not alter identifiers, routes, sorting, or API contracts.
