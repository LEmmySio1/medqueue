# 0108: Page-Action Search Icon Inset

## Status

Accepted

## Context

Administrator and root directory pages pass native search inputs into the shared `PageActions` control bar. The component correctly rendered a search icon, but page-level `px-3` utility classes could override the shared `pl-10` rule. That left the icon overlapping the placeholder text.

## Decision

Make the shared `portal-page-actions__search > input` left inset authoritative with Tailwind's important `!pl-10` utility. The icon remains positioned at the shared 0.75rem inset, and every direct native search input receives sufficient text clearance without per-page overrides.

## Consequences

The administrator and root portals retain their existing search-input markup, sizing, focus styles, and accessible labels. Future page-level horizontal padding utilities cannot regress the icon-to-text clearance in the shared page header control section.

## Verification

Run Prettier for the changed stylesheet and documentation, then `pnpm --filter @medqueue/web build`. Manually inspect administrator and root directory page headers at desktop and narrow widths.
