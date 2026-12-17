# ADR 0106: Tabler web iconography

## Status

Accepted

## Context

The web application used a mixture of shared Tabler navigation icons and individually authored inline SVG paths. The duplicate icon definitions made visual consistency and accessibility reviews harder, and created unnecessary local icon maintenance.

## Decision

Use `@tabler/icons-react` for every interface icon in `apps/web/src`. Select Tabler components that preserve each existing icon's intent, apply the existing CSS classes for size, color, and motion, and retain accessible names on icon-only controls.

## Consequences

The web interface has one icon source, while the bundle can continue to tree-shake individual icon imports. New web UI should import the needed Tabler component rather than adding inline SVG markup.
