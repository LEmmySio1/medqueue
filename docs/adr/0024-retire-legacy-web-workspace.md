# ADR 0024: Retire the Legacy Web Workspace

## Status

Accepted

## Context

MedQueue Flow previously contained two browser applications. The legacy portal was retired after the dashboard took ownership of the public, patient, and operational browser experiences. Keeping both workspaces had created duplicate setup, routing, and authentication documentation.

## Decision

Remove the legacy portal workspace and stop exposing its workspace scripts. The dashboard is the sole browser application and is started alongside the API by the root `pnpm dev` command.

Repository, API, dashboard, and contributor documentation must no longer direct developers to the retired portal or its browser environment variables. Dashboard-specific configuration is documented through the active web workspace's `.env.example`, whose API default matches the root API development command.

## Consequences

Developers who relied on the retired portal must use the dashboard routes and configuration instead. No patient data, secrets, or environment files are migrated by this removal.

## Verification

Run `pnpm install --lockfile-only` and the active web workspace build.
