# ADR 0031: Keep contributor guidance concise and durable

**Status:** Accepted

## Context

The root contributor guide accumulated implementation history, duplicated UI details, and mandatory documentation updates for routine changes. That made the governing rules hard to find and increased delivery overhead without improving safety or consistency.

## Decision

The root `AGENTS.md` is the concise source of truth for repository-wide contribution rules. It retains safety, privacy, authorization, structural, accessibility, and verification constraints, but moves detailed product decisions to their existing ADRs and workspace documentation.

Documentation changes are required when they communicate a behavior, architecture, operations, authorization, or deployment change. Routine implementation work does not require synchronized edits to every README, guide, and ADR.

Contributor terminology uses route-accurate portal names: admin portal (`/admin`, `apps/web/src/pages/admin`), root portal (`/root`, `apps/web/src/pages/root`), patient portal (`/patient`, `apps/web/src/pages/patient`), and public portal (the public `/`, `/login`, `/register`, and `/explore` routes in `apps/web/src/pages/public`).

## Consequences

Contributors can apply safety, authorization, UI, data, and verification rules without reconciling duplicates. Product-specific decisions remain available through ADRs and workspace documentation. This documentation-only change needs no API rollout or database migration.

## Verification

Review the guide for workspace coverage, authorization constraints, and verification requirements. Run `git diff --check`.
