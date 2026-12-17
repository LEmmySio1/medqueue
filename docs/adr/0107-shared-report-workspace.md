# 0107: Shared Report Workspace

## Status

Accepted

## Context

The operations Reports and root Reports pages duplicated the same report-card layout, filter controls, patient selector, PDF download lifecycle, notices, and accessibility states. The copies had small, intentional differences for authorization scope, report availability, API endpoints, and clinical-report labeling.

## Decision

Use `apps/web/src/shared/components/ReportWorkspace.tsx` as the single report workspace implementation. The administrator route supplies the `facility` scope and the root route supplies the `root` scope through minimal route wrappers. The shared component owns common presentation and download behavior, while its scope config preserves the authorized API route, selected-facility requirement, eligible report set, role restrictions, network-specific report types, and download filename.

## Consequences

The user-visible report experience and API authorization boundaries are unchanged. Root reports never read active facility context; facility reports continue requiring an active authorized facility. Future report-card or shared control changes now apply consistently across the two protected portals without moving API authorization into the browser.

## Verification

Run `pnpm exec prettier --check` for the changed files, `pnpm --filter @medqueue/web build`, and manually verify root and operations report downloads for every authorized role.
