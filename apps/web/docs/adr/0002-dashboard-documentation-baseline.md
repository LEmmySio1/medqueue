# ADR 0002: Dashboard Documentation Baseline

## Status

Accepted

## Context

The dashboard combines public, patient, and facility-scoped operational views. Its documentation must make role routing, facility context, session disposal, and local development clear while preserving privacy and authorization boundaries.

## Decision

Maintain the dashboard documentation as a three-part set:

- `README.md` explains local configuration, routes, source layout, session behavior, and operational UI behavior.
- `AGENTS.md` defines page/component placement, shared UI rules, accessibility expectations, and facility/role safeguards.
- `docs/adr/` records durable decisions about patient workflows, routing, and dashboard architecture.
- The active-facility status indicator remains green in both themes as a semantic live-context signal; it is a scoped exception to the dark portal's neutral utility-fill palette.

Documentation describes only authorized, privacy-minimized behavior and must not include secrets or real patient records.

## Verification

Review the linked files for route and configuration accuracy. Run `pnpm --filter @medqueue/web build` when a dashboard implementation change accompanies documentation updates.
