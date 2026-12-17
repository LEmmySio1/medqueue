# ADR 0039: Shared readable date and time presentation

## Status

Accepted

## Context

Admin and patient screens mixed localized calendar dates with raw `YYYY-MM-DD` and 24-hour clock values. Duplicate local formatters could also disagree or shift a date-only value across time zones.

## Decision

Use browser-safe helpers in `apps/web/src/utils/dateTime.ts` for display-only formatting. Calendar dates use `YYYY-MM-DD` without shifting a date-only value; clock values use 12-hour AM/PM notation. Timestamp dates use the validated `VITE_TIMEZONE` setting, defaulting safely to `UTC` when the setting is absent or invalid. Apply the helpers to appointment, schedule, directory, booking, search, file, template, and announcement displays on both workspaces. Preserve machine-readable ISO dates and 24-hour times in controls, requests, and persistence.

## Consequences

Users see a consistent date/time presentation and safe fallback text for missing or malformed values. No API response, authorization, migration, or database behavior changes.

## Verification

The web production build and Node tests, including date/time boundary cases, pass. Changed files pass Prettier. The source-only repository check retains unrelated existing formatting warnings.
