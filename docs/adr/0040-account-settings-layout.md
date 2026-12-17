# ADR 0040: Account Settings Layout

## Status

Accepted

## Context

The shared Account Settings component is used in both the operational dashboard and patient portal. Its vertically stacked, width-limited cards left substantial unused desktop space and did not clearly distinguish the primary password workflow from the supporting session preference.

## Decision

Use a responsive two-column layout at desktop widths. Password security is the primary, wider panel; idle timeout is a compact companion panel. Each panel has a concise purpose, a semantic visual cue, and a clear action area. The page returns to a single column on narrow screens.

Password validation, the saved local idle-timeout preference, and automatic sign-out behavior are unchanged. No API, authorization, database, or migration change is required.

## Consequences

Account Settings has a clearer visual hierarchy in both authenticated workspaces without duplicating the shared password field or searchable dropdown behavior. The existing inline notice remains the feedback mechanism for successful and failed actions.

## Verification

Run Prettier and the web production build. Manually verify password validation and submission, timeout selection and persistence, automatic sign-out timing, and the one-column mobile layout.
