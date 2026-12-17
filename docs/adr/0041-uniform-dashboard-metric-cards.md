# ADR 0041: Uniform Dashboard Metric Cards

## Status

Accepted

## Context

Root/administrator, doctor, nurse, and staff dashboards share the same facility metrics, but content-driven tile heights could vary between rendered dashboard states.

## Decision

Each `DashboardMetrics` tile uses a fixed 10rem height and distributes its label, numeric value, and facility context vertically. The shared component remains the only implementation for operational-role metrics.

## Consequences

The shared four-card row retains a uniform visual rhythm across all operational dashboards and responsive breakpoints. Metric values, facility authorization, API contracts, and database behavior are unchanged.

## Verification

Run Prettier and the web production build. Verify root/administrator, doctor, nurse, and staff dashboards at desktop and narrow widths.
