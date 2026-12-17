# ADR 0067: Use pnpm for workspace scripts and local executables

## Status

Accepted

## Context

MedQueue Flow is a pnpm workspace. Mixing `npm`, `npx`, and pnpm in manifest scripts can select a different dependency layout, bypass the lockfile's intended resolution, and make workspace targeting inconsistent across developer and CI environments.

## Decision

All `package.json` scripts use pnpm. Root scripts target applications with `pnpm --filter <workspace> run <script>`, workspace-local binaries run through `pnpm exec`, and nested scripts use `pnpm run`. Runtime commands such as `node` and `ts-node` remain appropriate for starting compiled code and TypeScript tools. The root manifest pins pnpm 12 with `packageManager` and records the supported pnpm engine.

## Consequences

Developers and CI install and run commands with pnpm 12 or later. Scripts now consistently resolve workspace dependencies and local binaries from the pnpm-managed installation. New package scripts must not invoke `npm`, `npx`, or another package manager.
