# ADR 0007: Centralize keyboard navigation in shared menu and dropdown controls

## Context

The shared account menu and searchable dropdown are used across patient, facility, and root portals. Click-only behavior in either control would require each consumer to recreate keyboard support and could leave keyboard users without a predictable way to dismiss overlays or move through filtered dropdown results.

## Decision

The shared account menu owns Arrow Down and Arrow Up entry navigation, Escape dismissal, and focus restoration to its trigger. Its host portal header must remain above adjacent navigation or breadcrumb strips while the menu is open, so the account summary and actions are never visually clipped. The shared searchable dropdown owns Arrow-key and Home/End active-option navigation, Enter selection, Escape dismissal, trigger focus restoration, and the matching combobox/listbox ARIA relationship.

Portal pages continue to supply only menu actions and dropdown options; they do not implement their own keyboard handlers for these shared controls.

## Consequences

Keyboard behavior and visible account actions are consistent across every portal that uses the controls, including filtered dropdown results rendered in the document portal. This is a client-side accessibility improvement only: it does not change API contracts, authorization, or persisted data.
