# ADR 0100: Shared administrator and root top-bar theme switch

**Status:** Accepted

## Context

Administrator and root users could change the saved portal theme only from Account Settings, despite the choice affecting every page in their operational workspaces. Their shared page controller/action surface also needed a quieter visual distinction without adding repeated labels.

## Decision

Add one accessible shared `ThemeSwitch` immediately before the notification bell in both administrator and root dashboard layouts. It uses the existing authenticated account theme endpoint, applies the choice optimistically, restores the previous choice if persistence fails, and listens for the shared theme-change event so it remains synchronized with Account Settings. The shared `PageActions` wrapper is presentation-only rather than a labeled landmark, and its light-theme surface changes from white to a restrained slate tint.

## Consequences

All existing administrator and root page and nested-page controller/action blocks receive the unlabeled, darker light-mode surface through the shared component. Theme changes remain user-scoped, server-persisted, keyboard-accessible, and independent of facility context. No API, authorization, or database change is required.
