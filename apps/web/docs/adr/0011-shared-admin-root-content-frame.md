# ADR 0011: Shared Administrator and Root Content Frame

## Status

Accepted

## Context

Administrator and root routes share comparable operational content but could expand to different widths as viewport breakpoints changed. Page-specific outer containers or padding would compound that difference and make navigation between the two workspaces feel unstable.

## Decision

Both dashboard layouts own a full-width scrollable content frame at every breakpoint. The frame provides 1rem mobile, 1.5rem small-screen, and 2.25rem large-screen gutters. Portal child pages and detail views use this frame and must not add a competing outer width constraint or page-level padding wrapper; internal cards and structured headers continue to own their local spacing.

## Consequences

Administrator and root content fills the available portal workspace consistently regardless of viewport width. New portal pages inherit the spacing by default, while purpose-built records, tables, and dialogs retain their local layout controls. This is presentation-only and does not affect authorization, data scope, or API behavior.

## Verification

Run `pnpm --filter @medqueue/web lint` and `pnpm --filter @medqueue/web build`. At mobile, small, and desktop widths, verify administrator and root pages have matching outer gutters and that content fills the available portal workspace.
