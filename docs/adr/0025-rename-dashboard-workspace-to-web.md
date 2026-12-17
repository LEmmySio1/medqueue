# ADR 0025: Rename the Dashboard Workspace to Web

## Status

Accepted

## Context

The dashboard is the sole browser application after retirement of the legacy portal. Its former directory and package name included an unnecessary `dashboard` suffix, while the workspace now owns every browser-facing route.

## Decision

Rename the dashboard workspace from `apps/web-dashboard` to `apps/web` and rename its package from `@medqueue/web-dashboard` to `@medqueue/web`. The root `dev:web` and `dev` scripts target this workspace.

All repository documentation, build commands, workspace references, environment-file paths, and lockfile importer metadata use the new name.

## Verification

Run `pnpm install --lockfile-only`, `pnpm --filter @medqueue/web build`, and search the repository for stale former-workspace references.
