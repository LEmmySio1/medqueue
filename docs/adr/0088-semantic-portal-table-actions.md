# ADR 0088: Use semantic variants for administrator and root table actions

**Status:** Accepted

## Context

Administrator and root portal tables offered the same row actions with page-local button styling. That made the purpose of view, edit, confirmation, workflow, and cancellation controls inconsistent across directory and appointment views.

## Decision

Use the shared `TableActionButton` in every rendered administrator and root table action cell. Its variants are assigned by intent: neutral for viewing, informational for editing, success for confirmation, primary for workflow handoffs or notifications, and danger for cancellation or destructive work. The control retains visible keyboard focus and disabled-state treatment.

## Consequences

The portals preserve their routes, data, authorization, and action behavior while presenting consistent, accessible row controls. New table actions can use the shared semantic vocabulary instead of duplicating Tailwind class strings.
